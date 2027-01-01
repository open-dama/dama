import 'dart:async';
import 'dart:convert';

import 'package:dama_mobile/core/cache/query_cache.dart';
import 'package:dama_mobile/core/cache/skip_store.dart';
import 'package:dama_mobile/core/network/api_config.dart';
import 'package:dama_mobile/core/ui/shimmer_skeletons.dart';
import 'package:dama_mobile/core/ui/skip_pagination_bar.dart';
import 'package:dama_mobile/features/campaign/cup_campaign_closeout.dart';
import 'package:dama_mobile/features/leaderboard/leaderboard_cubit.dart'
    show SkipMeta;
import 'package:dama_mobile/features/notifications/notification_inbox_live.dart';
import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;

class CupCampaignRedeemPage extends StatefulWidget {
  const CupCampaignRedeemPage({
    super.key,
    required this.accessToken,
    required this.config,
    this.embedded = false,
  });

  final String accessToken;
  final ApiConfig config;
  final bool embedded;

  @override
  State<CupCampaignRedeemPage> createState() => _CupCampaignRedeemPageState();
}

class _CupCampaignRedeemPageState extends State<CupCampaignRedeemPage> {
  Map<String, dynamic>? _chrome;
  List<dynamic> _history = const [];
  SkipMeta? _meta;
  bool _platformEnabled = false;
  bool _loading = true;
  String _error = '';
  int _skip = 0;
  String _q = '';
  Timer? _searchDebounce;
  final _search = TextEditingController();
  static const _skipKey = 'cup_campaign_redeem';
  bool _painted = false;
  StreamSubscription<void>? _live;

  String _t(String key) => ((_chrome?[key] ?? '') as String).trim();

  int get _pageSize => int.tryParse(_t('list_page_size')) ?? 0;

  String get _cacheKey => CacheKeys.cupCampaign(widget.accessToken, 'redeem');

  bool? _tabVisible;

  @override
  void initState() {
    super.initState();
    _skip = SkipStore.read(_skipKey);
    _paintCached();
    _load();
    _live = NotificationInboxLive.changes.listen((_) {
      if (mounted) unawaited(_load());
    });
  }

  bool _routeCovered = false;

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

  void _paintCached() {
    final cached = QueryCache.read<Map<String, Object?>>(
      _cacheKey,
      allowStale: true,
    );
    if (cached == null || cached['skip'] != _skip) return;
    _chrome = cached['chrome'] as Map<String, dynamic>?;
    _history = cached['history'] as List<dynamic>;
    _meta = cached['meta'] as SkipMeta?;
    _platformEnabled = true;
    _loading = false;
    _painted = true;
  }

  @override
  void dispose() {
    _searchDebounce?.cancel();
    unawaited(_live?.cancel());
    _search.dispose();
    super.dispose();
  }

  String _fmtInstant(String raw) {
    final value = raw.trim();
    if (value.isEmpty) return '';
    final parsed = DateTime.tryParse(value);
    if (parsed == null) return value;
    final local = parsed.toLocal();
    String two(int n) => n.toString().padLeft(2, '0');
    return '${local.year}-${two(local.month)}-${two(local.day)} ${two(local.hour)}:${two(local.minute)}';
  }

  Future<void> _load({int? skip}) async {
    final nextSkip = skip ?? _skip;
    // A failed background revalidation keeps the cached history on screen.
    final silent = _painted;
    try {
      final flagsRes = await http.get(
        Uri.parse('${widget.config.restUrl}/feature-flags'),
      );
      if (silent && flagsRes.statusCode >= 300) return;
      var enabled = false;
      if (flagsRes.statusCode < 300) {
        final flags = jsonDecode(flagsRes.body);
        if (flags is Map) {
          enabled = flags['cupCampaignEnabled'] == true ||
              flags['cup_campaign_enabled'] == true;
        }
      }
      if (!enabled) {
        QueryCache.invalidate(_cacheKey);
        try {
          final chromeRes = await http.get(
            Uri.parse('${widget.config.restUrl}/public/cup-campaign-chrome'),
          );
          if (chromeRes.statusCode < 300) {
            final map = jsonDecode(chromeRes.body);
            if (map is Map) _chrome = Map<String, dynamic>.from(map);
          }
        } catch (_) {}
        if (!mounted) return;
        setState(() {
          _platformEnabled = false;
          _loading = false;
          _painted = true;
        });
        return;
      }
      final chromeRes = await http.get(
        Uri.parse('${widget.config.restUrl}/public/cup-campaign-chrome'),
      );
      if (!mounted) return;
      if (chromeRes.statusCode >= 300) {
        if (silent) return;
        setState(() {
          _platformEnabled = true;
          _chrome = null;
          _loading = false;
          _error = '';
        });
        return;
      }
      final map = jsonDecode(chromeRes.body);
      _chrome = map is Map ? Map<String, dynamic>.from(map) : null;
      final pageSize = _pageSize;
      if (pageSize > 0) {
        final histUri = Uri.parse(
          '${widget.config.restUrl}/cup-campaigns/passes/history',
        ).replace(queryParameters: {
          'skip': '$nextSkip',
          'limit': '$pageSize',
          if (_q.trim().isNotEmpty) 'q': _q.trim(),
        });
        final histRes = await http.get(
          histUri,
          headers: {'Authorization': 'Bearer ${widget.accessToken}'},
        );
        if (histRes.statusCode >= 300) {
          if (!mounted || silent) return;
          setState(() {
            _loading = false;
            _error = _t('load_failed');
          });
          return;
        }
        final hist = jsonDecode(histRes.body);
        if (hist is Map) {
          _history = hist['passes'] as List<dynamic>? ?? const [];
          final metaRaw = hist['meta'];
          _meta = metaRaw is Map
              ? SkipMeta.fromJson(Map<String, dynamic>.from(metaRaw))
              : null;
          _skip = nextSkip;
          unawaited(SkipStore.write(_skipKey, nextSkip));
          // Search resets on a new visit, so cache the unfiltered history.
          if (_q.trim().isEmpty) {
            QueryCache.write(_cacheKey, <String, Object?>{
              'skip': nextSkip,
              'chrome': _chrome,
              'history': _history,
              'meta': _meta,
            });
          }
        }
      } else if (_t('list_page_size').isEmpty) {
        if (!mounted) return;
        setState(() {
          _loading = false;
          _error = _t('chrome_unavailable');
        });
        return;
      }
      if (!mounted) return;
      setState(() {
        _platformEnabled = true;
        _loading = false;
        _painted = true;
        _error = '';
      });
    } catch (_) {
      if (_chrome == null) {
        try {
          final chromeRes = await http.get(
            Uri.parse('${widget.config.restUrl}/public/cup-campaign-chrome'),
          );
          if (chromeRes.statusCode < 300) {
            final map = jsonDecode(chromeRes.body);
            if (map is Map) _chrome = Map<String, dynamic>.from(map);
          }
        } catch (_) {}
      }
      if (!mounted || silent) return;
      setState(() {
        _loading = false;
        _error = _t('load_failed');
      });
    }
  }

  String _join(List<String> parts) {
    final clean = parts.where((s) => s.trim().isNotEmpty).toList();
    final sep = _t('meta_separator');
    if (sep.isEmpty) return '';
    return clean.join(sep);
  }

  Widget _body() {
    final title = _t('redeem_page_title');
    final ready = title.isNotEmpty &&
        _t('redeem_closeout_blurb').isNotEmpty &&
        _t('redeem_code_label').isNotEmpty &&
        _t('redeem_scan').isNotEmpty &&
        _t('redeem_verify').isNotEmpty &&
        _t('redeem_verifying').isNotEmpty &&
        _t('redeem_ok').isNotEmpty &&
        _t('redeem_missing').isNotEmpty &&
        _t('redeem_used').isNotEmpty &&
        _t('redeem_expired').isNotEmpty &&
        _t('err_code').isNotEmpty &&
        _t('meta_separator').isNotEmpty &&
        _t('pass_active').isNotEmpty &&
        _t('pass_used').isNotEmpty &&
        _t('pass_expired').isNotEmpty &&
        _t('redeem_scan_title').isNotEmpty &&
        _t('redeem_scan_blurb').isNotEmpty &&
        _t('redeem_scan_start').isNotEmpty &&
        _t('redeem_scan_cancel').isNotEmpty &&
        _t('redeem_scan_switch').isNotEmpty &&
        _t('redeem_scan_starting').isNotEmpty &&
        _t('redeem_scan_invalid').isNotEmpty &&
        _t('redeem_scan_camera').isNotEmpty;
    if (_loading) {
      return const CampaignRedeemPageSkeleton();
    }
    if (_error.isNotEmpty) {
      return Center(child: Text(_error, textAlign: TextAlign.center));
    }
    if (!_platformEnabled) {
      final msg = _t('campaign_off');
      return msg.isEmpty
          ? const CampaignRedeemPageSkeleton()
          : Center(child: Text(msg, textAlign: TextAlign.center));
    }
    if (_chrome == null || !ready) {
      final msg = _t('chrome_unavailable');
      return msg.isEmpty
          ? const CampaignRedeemPageSkeleton()
          : Center(child: Text(msg, textAlign: TextAlign.center));
    }
    return RefreshIndicator(
      onRefresh: () => _load(skip: _skip),
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          if (!widget.embedded && title.isNotEmpty)
            Text(title, style: Theme.of(context).textTheme.titleLarge),
          if (_t('redeem_page_blurb').isNotEmpty) ...[
            const SizedBox(height: 8),
            Text(_t('redeem_page_blurb')),
          ],
          const SizedBox(height: 16),
          CupCampaignCloseout(
            accessToken: widget.accessToken,
            config: widget.config,
            chrome: _chrome!,
            onRedeemed: () => _load(skip: 0),
          ),
          if (_t('recent_redemptions_title').isNotEmpty) ...[
            const SizedBox(height: 24),
            Text(
              _t('recent_redemptions_title'),
              style: Theme.of(context).textTheme.titleMedium,
            ),
            const SizedBox(height: 8),
            if (_t('search_passes_placeholder').isNotEmpty)
              TextField(
                controller: _search,
                decoration: InputDecoration(
                  hintText: _t('search_passes_placeholder'),
                  helperText: _t('search_passes_blurb').isEmpty
                      ? null
                      : _t('search_passes_blurb'),
                  helperMaxLines: 4,
                  border: const OutlineInputBorder(),
                ),
                onChanged: (value) {
                  _searchDebounce?.cancel();
                  _searchDebounce =
                      Timer(const Duration(milliseconds: 250), () {
                    _q = value;
                    unawaited(SkipStore.clear(_skipKey));
                    unawaited(_load(skip: 0));
                  });
                },
              ),
            const SizedBox(height: 8),
            if (_history.isEmpty && _t('empty_redemptions').isNotEmpty)
              Text(_t('empty_redemptions')),
            ..._history.whereType<Map>().map((raw) {
              final row = Map<String, dynamic>.from(raw);
              return ListTile(
                contentPadding: EdgeInsets.zero,
                title: Text((row['title'] ?? '').toString()),
                subtitle: Text(
                  _join([
                    (row['entity_title'] ?? '').toString(),
                    (row['username'] ?? '').toString(),
                    (row['code'] ?? '').toString(),
                    _fmtInstant((row['used_at'] ?? '').toString()),
                  ]),
                ),
              );
            }),
            if (_meta != null && _meta!.totalPages > 1)
              SkipPaginationBar(
                meta: _meta!,
                onSkip: (skip) => unawaited(_load(skip: skip)),
              ),
          ],
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final title = _t('redeem_page_title');
    if (widget.embedded) return _body();
    return Scaffold(
      appBar: AppBar(title: title.isEmpty ? null : Text(title)),
      body: _body(),
    );
  }
}
