import 'dart:async';
import 'dart:convert';

import 'package:dama_mobile/core/cache/query_cache.dart';
import 'package:dama_mobile/core/cache/skip_store.dart';
import 'package:dama_mobile/core/network/api_config.dart';
import 'package:dama_mobile/core/theme/dama_theme.dart';
import 'package:dama_mobile/core/ui/shimmer_skeletons.dart';
import 'package:dama_mobile/core/ui/skip_pagination_bar.dart';
import 'package:dama_mobile/features/leaderboard/leaderboard_cubit.dart'
    show SkipMeta;
import 'package:dama_mobile/features/notifications/notification_inbox_live.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:http/http.dart' as http;

class CupOffersPage extends StatefulWidget {
  const CupOffersPage({
    super.key,
    required this.accessToken,
    required this.config,
    this.entityKind = '',
    this.entityId = '',
  });

  final String accessToken;
  final ApiConfig config;
  final String entityKind;
  final String entityId;

  @override
  State<CupOffersPage> createState() => _CupOffersPageState();
}

class _CupOffersPageState extends State<CupOffersPage> {
  Map<String, dynamic>? _chrome;
  Map<String, dynamic>? _cup;
  List<dynamic> _passes = const [];
  List<dynamic> _cups = const [];
  SkipMeta? _meta;
  SkipMeta? _cupMeta;
  bool _passesEnabled = false;
  bool _loading = true;
  bool _claimBusy = false;
  String _error = '';
  int _skip = 0;
  int _cupSkip = 0;
  String _cupQ = '';
  String _passQ = '';
  Timer? _refresh;
  Timer? _cupSearchDebounce;
  Timer? _passSearchDebounce;
  final _cupSearch = TextEditingController();
  final _passSearch = TextEditingController();
  static const _skipKey = 'cup_offers';
  static const _cupSkipKey = 'cup_offers_cups';

  bool get _hasCup =>
      widget.entityKind.trim().isNotEmpty && widget.entityId.trim().isNotEmpty;

  String get _cacheKey => CacheKeys.cupCampaign(
        widget.accessToken,
        'offers:${widget.entityKind.trim()}:${widget.entityId.trim()}',
      );

  void _paintCached() {
    final cached = QueryCache.read<Map<String, Object?>>(
      _cacheKey,
      allowStale: true,
    );
    if (cached == null ||
        cached['skip'] != _skip ||
        cached['cupSkip'] != _cupSkip) {
      return;
    }
    _chrome = cached['chrome'] as Map<String, dynamic>?;
    _cup = cached['cup'] as Map<String, dynamic>?;
    _passes = cached['passes'] as List<dynamic>;
    _cups = cached['cups'] as List<dynamic>;
    _meta = cached['meta'] as SkipMeta?;
    _cupMeta = cached['cupMeta'] as SkipMeta?;
    _passesEnabled = cached['passesEnabled'] as bool;
    _loading = false;
  }

  @override
  void initState() {
    super.initState();
    _skip = SkipStore.read(_skipKey);
    _cupSkip = SkipStore.read(_cupSkipKey);
    _paintCached();
    _load();
    _refresh = Timer.periodic(const Duration(seconds: 8), (_) {
      if (mounted) unawaited(_load());
    });
    _live = NotificationInboxLive.changes.listen((_) {
      if (mounted) unawaited(_load());
    });
  }

  StreamSubscription<void>? _live;

  bool _routeCovered = false;
  bool? _tabVisible;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final current = ModalRoute.of(context)?.isCurrent ?? true;
    if (!current) {
      _routeCovered = true;
    } else if (_routeCovered) {
      _routeCovered = false;
      unawaited(_load());
    }
    final visible = TickerMode.of(context);
    if (_tabVisible == false && visible) {
      unawaited(_load());
    }
    _tabVisible = visible;
  }

  @override
  void dispose() {
    _refresh?.cancel();
    unawaited(_live?.cancel());
    _cupSearchDebounce?.cancel();
    _passSearchDebounce?.cancel();
    _cupSearch.dispose();
    _passSearch.dispose();
    super.dispose();
  }

  String _t(String key) => ((_chrome?[key] ?? '') as String).trim();

  String _join(List<String> parts) {
    final clean = parts.where((s) => s.trim().isNotEmpty).toList();
    final sep = _t('meta_separator');
    if (sep.isEmpty) return '';
    return clean.join(sep);
  }

  bool get _ready =>
      _t('player_offers_title').isNotEmpty &&
      _t('player_offers_blurb').isNotEmpty &&
      _t('claim_action').isNotEmpty &&
      _t('show_qr').isNotEmpty &&
      _t('copy_code').isNotEmpty &&
      _t('copied').isNotEmpty &&
      _t('empty_offers').isNotEmpty &&
      _t('empty_player_passes').isNotEmpty &&
      _t('empty_passes').isNotEmpty &&
      _t('empty_player_cups').isNotEmpty &&
      _t('player_cups_title').isNotEmpty &&
      _t('wallet_passes_title').isNotEmpty &&
      _t('view_offers').isNotEmpty &&
      _t('col_cup').isNotEmpty &&
      _t('col_sponsor').isNotEmpty &&
      _t('col_wins').isNotEmpty &&
      _t('col_open').isNotEmpty &&
      _t('pass_active').isNotEmpty &&
      _t('pass_used').isNotEmpty &&
      _t('pass_expired').isNotEmpty &&
      _t('meta_separator').isNotEmpty;

  int get _pageSize => int.tryParse(_t('list_page_size')) ?? 0;

  Future<void> _load({int? skip, int? cupSkip}) async {
    final nextSkip = skip ?? _skip;
    final nextCupSkip = cupSkip ?? _cupSkip;
    // Polls and revalidation keep the painted data when a request fails.
    final silent = !_loading;
    try {
      final headers = {'Authorization': 'Bearer ${widget.accessToken}'};
      final chromeRes = await http.get(
        Uri.parse('${widget.config.restUrl}/public/cup-campaign-chrome'),
      );
      if (chromeRes.statusCode < 300) {
        _chrome = jsonDecode(chromeRes.body) as Map<String, dynamic>;
      }
      final pageSize = _pageSize;
      if (pageSize < 1) {
        if (mounted && !silent) {
          setState(() {
            _loading = false;
            _error = _t('chrome_unavailable');
          });
        }
        return;
      }
      final passUri = Uri.parse(
        '${widget.config.restUrl}/me/cup-campaign-passes',
      ).replace(queryParameters: {
        'skip': '$nextSkip',
        'limit': '$pageSize',
        'status': 'all',
        if (_hasCup) 'kind': widget.entityKind.trim(),
        if (_hasCup) 'id': widget.entityId.trim(),
        if (_passQ.trim().isNotEmpty) 'q': _passQ.trim(),
      });
      final passRes = await http.get(
        passUri,
        headers: headers,
      );
      if (passRes.statusCode >= 300) {
        if (mounted && !silent) {
          setState(() {
            _loading = false;
            _error = _t('load_failed');
          });
        }
        return;
      }
      final map = jsonDecode(passRes.body) as Map<String, dynamic>;
      _chrome = (map['chrome'] as Map<String, dynamic>?) ?? _chrome;
      _passes = map['passes'] as List<dynamic>? ?? const [];
      _passesEnabled = map['enabled'] == true;
      final metaRaw = map['meta'];
      _meta = metaRaw is Map
          ? SkipMeta.fromJson(Map<String, dynamic>.from(metaRaw))
          : null;
      _skip = nextSkip;
      unawaited(SkipStore.write(_skipKey, nextSkip));
      if (!_passesEnabled && !_hasCup) {
        _passes = const [];
      }
      if (!_hasCup) {
        final cupsRes = await http.get(
          Uri.parse('${widget.config.restUrl}/me/cup-campaign-cups').replace(
            queryParameters: {
              'skip': '$nextCupSkip',
              'limit': '$pageSize',
              if (_cupQ.trim().isNotEmpty) 'q': _cupQ.trim(),
            },
          ),
          headers: headers,
        );
        if (cupsRes.statusCode >= 300) {
          if (mounted && !silent) {
            setState(() {
              _loading = false;
              _error = _t('load_failed');
            });
          }
          return;
        }
        final cupsMap = jsonDecode(cupsRes.body) as Map<String, dynamic>;
        _chrome = (cupsMap['chrome'] as Map<String, dynamic>?) ?? _chrome;
        _cups = cupsMap['cups'] as List<dynamic>? ?? const [];
        if (cupsMap['enabled'] == false) {
          _passesEnabled = false;
          _cups = const [];
        }
        final cupMetaRaw = cupsMap['meta'];
        _cupMeta = cupMetaRaw is Map
            ? SkipMeta.fromJson(Map<String, dynamic>.from(cupMetaRaw))
            : null;
        _cupSkip = nextCupSkip;
        unawaited(SkipStore.write(_cupSkipKey, nextCupSkip));
      } else {
        final kind = widget.entityKind.trim();
        final id = widget.entityId.trim();
        final cupRes = await http.get(
          Uri.parse('${widget.config.restUrl}/cup-campaigns/$kind/$id'),
          headers: headers,
        );
        if (cupRes.statusCode < 300) {
          _cup = jsonDecode(cupRes.body) as Map<String, dynamic>;
          _chrome = (_cup?['chrome'] as Map<String, dynamic>?) ?? _chrome;
        } else if (mounted && !silent) {
          setState(() {
            _loading = false;
            _error = _t('load_failed');
          });
          return;
        }
      }
      if (mounted) {
        setState(() {
          _loading = false;
          _error = '';
        });
        // Searches reset on a new visit, so cache the unsearched view.
        if (_cupQ.trim().isEmpty && _passQ.trim().isEmpty) {
          QueryCache.write(_cacheKey, <String, Object?>{
            'skip': _skip,
            'cupSkip': _cupSkip,
            'chrome': _chrome,
            'cup': _cup,
            'passes': _passes,
            'cups': _cups,
            'meta': _meta,
            'cupMeta': _cupMeta,
            'passesEnabled': _passesEnabled,
          });
        }
      }
    } catch (_) {
      if (mounted && !silent) {
        setState(() {
          _loading = false;
          _error = _t('load_failed');
        });
      }
    }
  }

  Future<void> _claim(String offerId) async {
    final kind = widget.entityKind.trim();
    final id = widget.entityId.trim();
    if (kind.isEmpty || id.isEmpty || _claimBusy) return;
    setState(() => _claimBusy = true);
    try {
      final res = await http.post(
        Uri.parse('${widget.config.restUrl}/cup-campaigns/$kind/$id/claim'),
        headers: {
          'Authorization': 'Bearer ${widget.accessToken}',
          'Content-Type': 'application/json',
        },
        body: jsonEncode({'offer_id': offerId}),
      );
      if (!mounted) return;
      if (res.statusCode >= 300) {
        final map = jsonDecode(res.body);
        final key = map is Map ? (map['error_key'] ?? '').toString() : '';
        final msg = key.isNotEmpty ? _t(key) : '';
        if (msg.isNotEmpty) {
          ScaffoldMessenger.of(context)
              .showSnackBar(SnackBar(content: Text(msg)));
        }
        return;
      }
      QueryCache.invalidatePrefix(CacheKeys.cupCampaigns);
      await _load();
      try {
        final map = jsonDecode(res.body);
        final pass = map is Map ? map['pass'] : null;
        if (pass is Map) {
          await _showPassQr(Map<String, dynamic>.from(pass));
        }
      } catch (_) {}
    } finally {
      if (mounted) setState(() => _claimBusy = false);
    }
  }

  Future<void> _showPassQr(Map<String, dynamic> pass) async {
    final code = (pass['code'] ?? '').toString();
    if (code.trim().isEmpty) return;
    var status = (pass['status'] ?? '').toString();
    Timer? poll;
    if (!mounted) return;
    await showDialog<void>(
      context: context,
      builder: (dialogContext) {
        return StatefulBuilder(
          builder: (context, setDialogState) {
            poll ??= Timer.periodic(const Duration(seconds: 4), (_) async {
              try {
                final res = await http.get(
                  Uri.parse(
                    '${widget.config.restUrl}/cup-campaigns/passes/${Uri.encodeComponent(code)}',
                  ),
                  headers: {'Authorization': 'Bearer ${widget.accessToken}'},
                );
                if (res.statusCode >= 300) return;
                final map = jsonDecode(res.body);
                final next = map is Map ? map['pass'] : null;
                if (next is Map && next['status'] != null) {
                  try {
                    setDialogState(() => status = next['status'].toString());
                  } catch (_) {}
                }
              } catch (_) {}
            });
            return AlertDialog(
              title: Text((pass['title'] ?? '').toString()),
              content: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(code),
                  const SizedBox(height: 8),
                  Text(_status(status)),
                  if (status == 'active') ...[
                    const SizedBox(height: 12),
                    Image.network(
                      '${widget.config.restUrl}/cup-campaigns/passes/${Uri.encodeComponent(code)}/qr.png',
                      headers: {
                        'Authorization': 'Bearer ${widget.accessToken}',
                      },
                      width: 220,
                      height: 220,
                      loadingBuilder: (context, child, progress) {
                        if (progress == null) return child;
                        return const CupCampaignPassQrSkeleton();
                      },
                      errorBuilder: (_, __, ___) => const SizedBox(
                        width: 220,
                        height: 220,
                      ),
                    ),
                  ],
                ],
              ),
            );
          },
        );
      },
    );
    poll?.cancel();
    if (mounted) unawaited(_load());
  }

  String _status(String status) {
    if (status == 'used') return _t('pass_used');
    if (status == 'expired') return _t('pass_expired');
    if (status == 'active') return _t('pass_active');
    return '';
  }

  Future<void> _openCup(Map<String, dynamic> row) async {
    final kind = (row['entity_kind'] ?? '').toString().trim();
    final id = (row['entity_id'] ?? '').toString().trim();
    if (kind.isEmpty || id.isEmpty) return;
    await Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => CupOffersPage(
          accessToken: widget.accessToken,
          config: widget.config,
          entityKind: kind,
          entityId: id,
        ),
      ),
    );
    if (mounted) unawaited(_load());
  }

  @override
  Widget build(BuildContext context) {
    final tokens = damaColorsOf(context);
    if (_loading) {
      return Scaffold(
        appBar: AppBar(),
        body: CupOffersPageSkeleton(viewingCup: _hasCup),
      );
    }
    if (_error.isNotEmpty) {
      return Scaffold(
        appBar: AppBar(),
        body: Center(child: Text(_error, textAlign: TextAlign.center)),
      );
    }
    if (!_ready) {
      final msg = _t('chrome_unavailable');
      return Scaffold(
        appBar: AppBar(),
        body: msg.isEmpty
            ? CupOffersPageSkeleton(viewingCup: _hasCup)
            : Center(child: Text(msg, textAlign: TextAlign.center)),
      );
    }
    if (!_passesEnabled && (!_hasCup || _cup?['enabled'] != true)) {
      final msg = _t('campaign_off');
      return Scaffold(
        appBar: AppBar(),
        body: msg.isEmpty
            ? CupOffersPageSkeleton(viewingCup: _hasCup)
            : Center(child: Text(msg, textAlign: TextAlign.center)),
      );
    }
    final offers = (_cup?['offers'] as List<dynamic>? ?? const [])
        .whereType<Map<String, dynamic>>()
        .toList();
    final wins = (_cup?['wins'] as num?)?.toInt();
    final balance = (_cup?['balance'] as num?)?.toInt();
    final cupTitle =
        ((_cup?['entity_title'] ?? '') as Object).toString().trim();
    final pageTitle = _hasCup ? cupTitle : _t('player_offers_title');
    return Scaffold(
      appBar: AppBar(title: Text(pageTitle)),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Text(_t('player_offers_blurb'),
              style: TextStyle(color: tokens.onSurfaceMuted)),
          if (_hasCup && _t('player_offers_title').isNotEmpty)
            Align(
              alignment: Alignment.centerLeft,
              child: TextButton(
                onPressed: () => Navigator.of(context).maybePop(),
                child: Text(_t('player_offers_title')),
              ),
            ),
          if (_hasCup && _cup?['enabled'] != true)
            Text(
              _t('campaign_off'),
              style: TextStyle(color: tokens.onSurfaceMuted),
            ),
          if (!_hasCup) ...[
            const SizedBox(height: 16),
            if (_t('player_cups_title').isNotEmpty)
              Text(_t('player_cups_title'),
                  style: Theme.of(context).textTheme.titleMedium),
            if (_t('search_placeholder').isNotEmpty) ...[
              const SizedBox(height: 8),
              TextField(
                controller: _cupSearch,
                decoration: InputDecoration(
                  hintText: _t('search_placeholder'),
                  helperText:
                      _t('search_blurb').isEmpty ? null : _t('search_blurb'),
                  helperMaxLines: 4,
                  border: const OutlineInputBorder(),
                ),
                onChanged: (value) {
                  _cupSearchDebounce?.cancel();
                  _cupSearchDebounce =
                      Timer(const Duration(milliseconds: 250), () {
                    if (!mounted) return;
                    _cupQ = value;
                    unawaited(SkipStore.clear(_cupSkipKey));
                    unawaited(_load(cupSkip: 0));
                  });
                },
              ),
            ],
            const SizedBox(height: 8),
            if (_cups.isEmpty)
              Text(_t('empty_player_cups'),
                  style: TextStyle(color: tokens.onSurfaceMuted))
            else
              ..._cups.whereType<Map>().map((raw) {
                final row = Map<String, dynamic>.from(raw);
                final cup = (row['entity_title'] ?? '').toString();
                final sponsor = (row['sponsor_name'] ?? '').toString();
                final winsVal = row['wins'];
                final winsText =
                    winsVal is num ? '${_t('col_wins')} $winsVal' : '';
                return Card(
                  child: ListTile(
                    title: Text(cup),
                    subtitle: Text(
                      _join([
                        sponsor.isNotEmpty
                            ? '${_t('col_sponsor')} $sponsor'
                            : '',
                        winsText,
                      ]),
                    ),
                    trailing: Text(_t('view_offers')),
                    onTap: () => _openCup(row),
                  ),
                );
              }),
            if (_cupMeta != null && _cupMeta!.totalPages > 1)
              SkipPaginationBar(
                meta: _cupMeta!,
                onSkip: (skip) => unawaited(_load(cupSkip: skip)),
              ),
          ],
          if (_hasCup && _cup?['enabled'] == true) ...[
            const SizedBox(height: 16),
            if (_cup?['campaign'] is Map &&
                (_cup!['campaign'] as Map)['points_enabled'] == true &&
                balance != null &&
                _t('points_fmt').isNotEmpty)
              Text(
                _t('points_fmt').replaceAll('{balance}', '$balance').replaceAll(
                      '{symbol}',
                      (((_cup!['campaign'] as Map)['points_symbol'] ?? '')
                              as Object)
                          .toString(),
                    ),
              ),
            if (_cup?['campaign'] is Map &&
                (_cup!['campaign'] as Map)['points_enabled'] == true &&
                (_cup!['campaign'] as Map)['points_per_win'] is num &&
                _t('points_per_win_fmt').isNotEmpty)
              Text(
                _t('points_per_win_fmt')
                    .replaceAll(
                      '{points}',
                      '${(_cup!['campaign'] as Map)['points_per_win']}',
                    )
                    .replaceAll(
                      '{symbol}',
                      (((_cup!['campaign'] as Map)['points_symbol'] ?? '')
                              as Object)
                          .toString(),
                    ),
                style: TextStyle(color: tokens.onSurfaceMuted),
              ),
            if (wins != null && _t('progress_fmt').isNotEmpty)
              ...offers
                  .where((offer) {
                    final need = (offer['milestone_wins'] as num?)?.toInt();
                    return need != null && need > wins;
                  })
                  .take(1)
                  .map((offer) {
                    return Text(
                      _t('progress_fmt')
                          .replaceAll('{done}', '$wins')
                          .replaceAll('{need}', '${offer['milestone_wins']}')
                          .replaceAll(
                              '{offer}', (offer['title'] ?? '').toString()),
                      style: TextStyle(color: tokens.gold),
                    );
                  }),
            if (_cup?['campaign'] is Map &&
                (_cup!['campaign'] as Map)['points_enabled'] == true &&
                balance != null &&
                _t('almost_there_fmt').isNotEmpty)
              ...offers
                  .where((offer) {
                    final cost = (offer['points_cost'] as num?)?.toInt();
                    return cost != null && cost > balance;
                  })
                  .take(1)
                  .map((offer) {
                    final cost = (offer['points_cost'] as num).toInt();
                    return Text(
                      _t('almost_there_fmt')
                          .replaceAll('{left}', '${cost - balance}')
                          .replaceAll(
                            '{symbol}',
                            (((_cup?['campaign'] as Map?)?['points_symbol'] ??
                                    '') as Object)
                                .toString(),
                          )
                          .replaceAll(
                              '{offer}', (offer['title'] ?? '').toString()),
                      style: TextStyle(color: tokens.gold),
                    );
                  }),
            if (offers.isEmpty)
              Text(_t('empty_offers'),
                  style: TextStyle(color: tokens.onSurfaceMuted))
            else
              ...offers.map((offer) {
                final needWins = (offer['milestone_wins'] as num?)?.toInt();
                final pointsOn = _cup?['campaign'] is Map &&
                    (_cup!['campaign'] as Map)['points_enabled'] == true;
                final needPoints =
                    pointsOn ? (offer['points_cost'] as num?)?.toInt() : null;
                final lockedPointsOff = !pointsOn &&
                    ((offer['points_cost'] as num?)?.toInt() ?? 0) > 0 &&
                    (needWins == null || needWins <= 0);
                final locked = (needWins != null &&
                        needWins > 0 &&
                        (wins == null || wins < needWins)) ||
                    (needPoints != null &&
                        needPoints > 0 &&
                        (balance == null || balance < needPoints)) ||
                    lockedPointsOff;
                final note = (offer['claim_note'] ?? '').toString().trim();
                final desc = (offer['description'] ?? '').toString().trim();
                return Card(
                  child: Padding(
                    padding: const EdgeInsets.all(12),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text((offer['title'] ?? '').toString()),
                        if (desc.isNotEmpty)
                          Text(desc,
                              style: TextStyle(
                                  color: tokens.onSurfaceMuted, fontSize: 12)),
                        if (note.isNotEmpty)
                          Text(note,
                              style: TextStyle(
                                  color: tokens.onSurfaceMuted, fontSize: 12)),
                        if (needWins != null &&
                            needWins > 0 &&
                            _t('need_wins_fmt').isNotEmpty)
                          Text(
                            _t('need_wins_fmt')
                                .replaceAll('{need}', '$needWins'),
                            style: TextStyle(
                                color: tokens.onSurfaceMuted, fontSize: 12),
                          ),
                        if (needWins != null && needWins > 0 && wins != null)
                          LinearProgressIndicator(
                            value: (wins / needWins).clamp(0, 1).toDouble(),
                          ),
                        if (needPoints != null &&
                            needPoints > 0 &&
                            _t('need_points_fmt').isNotEmpty)
                          Text(
                            _t('need_points_fmt')
                                .replaceAll('{need}', '$needPoints')
                                .replaceAll(
                                  '{symbol}',
                                  (((_cup?['campaign']
                                              as Map?)?['points_symbol'] ??
                                          '') as Object)
                                      .toString(),
                                ),
                            style: TextStyle(
                                color: tokens.onSurfaceMuted, fontSize: 12),
                          ),
                        if (needPoints != null &&
                            needPoints > 0 &&
                            balance != null)
                          LinearProgressIndicator(
                            value:
                                (balance / needPoints).clamp(0, 1).toDouble(),
                          ),
                        Align(
                          alignment: Alignment.centerRight,
                          child: TextButton(
                            onPressed: locked || _claimBusy
                                ? null
                                : () => unawaited(
                                    _claim((offer['id'] ?? '').toString())),
                            child: Text(
                              _claimBusy && _t('claim_pending').isNotEmpty
                                  ? _t('claim_pending')
                                  : _t('claim_action'),
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                );
              }),
          ],
          const SizedBox(height: 16),
          Text(_t('wallet_passes_title'),
              style: Theme.of(context).textTheme.titleMedium),
          if (_t('search_passes_placeholder').isNotEmpty) ...[
            const SizedBox(height: 8),
            TextField(
              controller: _passSearch,
              decoration: InputDecoration(
                hintText: _t('search_passes_placeholder'),
                helperText: _t('search_passes_blurb').isEmpty
                    ? null
                    : _t('search_passes_blurb'),
                helperMaxLines: 4,
                border: const OutlineInputBorder(),
              ),
              onChanged: (value) {
                _passSearchDebounce?.cancel();
                _passSearchDebounce =
                    Timer(const Duration(milliseconds: 250), () {
                  if (!mounted) return;
                  _passQ = value;
                  unawaited(SkipStore.clear(_skipKey));
                  unawaited(_load(skip: 0));
                });
              },
            ),
          ],
          if (_passes.isEmpty)
            Text(_hasCup ? _t('empty_passes') : _t('empty_player_passes'),
                style: TextStyle(color: tokens.onSurfaceMuted))
          else
            ..._passes.whereType<Map<String, dynamic>>().map((pass) {
              final code = (pass['code'] ?? '').toString();
              return Card(
                child: Padding(
                  padding: const EdgeInsets.all(12),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text((pass['title'] ?? '').toString()),
                      Text(
                        _join([
                          if (!_hasCup) (pass['entity_title'] ?? '').toString(),
                          (pass['sponsor_name'] ?? '').toString(),
                          _status((pass['status'] ?? '').toString()),
                        ]),
                        style: TextStyle(
                            color: tokens.onSurfaceMuted, fontSize: 12),
                      ),
                      if ((pass['claim_note'] ?? '')
                          .toString()
                          .trim()
                          .isNotEmpty)
                        Text(
                          (pass['claim_note'] ?? '').toString(),
                          style: TextStyle(
                              color: tokens.onSurfaceMuted, fontSize: 12),
                        ),
                      if ((pass['expires_at'] ?? '')
                              .toString()
                              .trim()
                              .isNotEmpty &&
                          _t('expires_fmt').isNotEmpty)
                        Text(
                          _t('expires_fmt').replaceAll(
                            '{date}',
                            (pass['expires_at'] ?? '').toString().length >= 10
                                ? (pass['expires_at'] ?? '')
                                    .toString()
                                    .substring(0, 10)
                                : (pass['expires_at'] ?? '').toString(),
                          ),
                          style: TextStyle(
                              color: tokens.onSurfaceMuted, fontSize: 12),
                        )
                      else if (_t('no_expiry').isNotEmpty)
                        Text(
                          _t('no_expiry'),
                          style: TextStyle(
                              color: tokens.onSurfaceMuted, fontSize: 12),
                        ),
                      Text(code),
                      Wrap(
                        spacing: 8,
                        children: [
                          TextButton(
                            onPressed: () {
                              unawaited(_showPassQr(pass));
                            },
                            child: Text(_t('show_qr')),
                          ),
                          TextButton(
                            onPressed: () async {
                              await Clipboard.setData(
                                  ClipboardData(text: code));
                              if (!context.mounted) return;
                              final msg = _t('copied');
                              if (msg.isNotEmpty) {
                                ScaffoldMessenger.of(context)
                                    .showSnackBar(SnackBar(content: Text(msg)));
                              }
                            },
                            child: Text(_t('copy_code')),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              );
            }),
          if (_meta != null && _meta!.totalPages > 1)
            SkipPaginationBar(
              meta: _meta!,
              onSkip: (skip) => unawaited(_load(skip: skip)),
            ),
        ],
      ),
    );
  }
}
