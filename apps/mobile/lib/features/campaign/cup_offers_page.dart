import 'dart:async';
import 'dart:convert';

import 'package:dama_mobile/core/network/api_config.dart';
import 'package:dama_mobile/core/theme/dama_theme.dart';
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
  bool _passesEnabled = false;
  Timer? _refresh;

  @override
  void initState() {
    super.initState();
    _load();
    _refresh = Timer.periodic(const Duration(seconds: 8), (_) {
      if (mounted) unawaited(_load());
    });
  }

  @override
  void dispose() {
    _refresh?.cancel();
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
      _t('card_title').isNotEmpty &&
      _t('claim_action').isNotEmpty &&
      _t('show_qr').isNotEmpty &&
      _t('copy_code').isNotEmpty &&
      _t('copied').isNotEmpty &&
      _t('empty_offers').isNotEmpty &&
      _t('empty_passes').isNotEmpty &&
      _t('wallet_passes_title').isNotEmpty &&
      _t('pass_active').isNotEmpty &&
      _t('pass_used').isNotEmpty &&
      _t('pass_expired').isNotEmpty &&
      _t('meta_separator').isNotEmpty;

  Future<void> _load() async {
    try {
      final headers = {'Authorization': 'Bearer ${widget.accessToken}'};
      final chromeRes = await http.get(
        Uri.parse('${widget.config.restUrl}/public/cup-campaign-chrome'),
      );
      if (chromeRes.statusCode < 300) {
        _chrome = jsonDecode(chromeRes.body) as Map<String, dynamic>;
      }
      final passRes = await http.get(
        Uri.parse('${widget.config.restUrl}/me/cup-campaign-passes'),
        headers: headers,
      );
      if (passRes.statusCode < 300) {
        final map = jsonDecode(passRes.body) as Map<String, dynamic>;
        _chrome = (map['chrome'] as Map<String, dynamic>?) ?? _chrome;
        _passes = map['passes'] as List<dynamic>? ?? const [];
        _passesEnabled = map['enabled'] == true;
        if (!_passesEnabled && widget.entityKind.trim().isEmpty) {
          _passes = const [];
        }
      }
      final kind = widget.entityKind.trim();
      final id = widget.entityId.trim();
      if (kind.isNotEmpty && id.isNotEmpty) {
        final cupRes = await http.get(
          Uri.parse('${widget.config.restUrl}/cup-campaigns/$kind/$id'),
          headers: headers,
        );
        if (cupRes.statusCode < 300) {
          _cup = jsonDecode(cupRes.body) as Map<String, dynamic>;
          _chrome = (_cup?['chrome'] as Map<String, dynamic>?) ?? _chrome;
          _passes = (_cup?['passes'] as List<dynamic>?) ?? _passes;
        }
      }
      if (mounted) setState(() {});
    } catch (_) {}
  }

  Future<void> _claim(String offerId) async {
    final kind = widget.entityKind.trim();
    final id = widget.entityId.trim();
    if (kind.isEmpty || id.isEmpty) return;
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
    await _load();
    try {
      final map = jsonDecode(res.body);
      final pass = map is Map ? map['pass'] : null;
      if (pass is Map) {
        await _showPassQr(Map<String, dynamic>.from(pass));
      }
    } catch (_) {}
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

  @override
  Widget build(BuildContext context) {
    final tokens = damaColorsOf(context);
    if (!_ready) {
      return Scaffold(
        appBar: AppBar(),
        body: const SizedBox.shrink(),
      );
    }
    if (!_passesEnabled && _cup?['enabled'] != true) {
      return Scaffold(
        appBar: AppBar(),
        body: const SizedBox.shrink(),
      );
    }
    final offers = (_cup?['offers'] as List<dynamic>? ?? const [])
        .whereType<Map<String, dynamic>>()
        .toList();
    final wins = (_cup?['wins'] as num?)?.toInt();
    final balance = (_cup?['balance'] as num?)?.toInt();
    return Scaffold(
      appBar: AppBar(title: Text(_t('card_title'))),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          if ((_t('wallet_passes_blurb')).isNotEmpty)
            Text(_t('wallet_passes_blurb'),
                style: TextStyle(color: tokens.onSurfaceMuted)),
          if (widget.entityKind.trim().isNotEmpty &&
              _cup?['enabled'] == true) ...[
            const SizedBox(height: 16),
            Text(_t('view_offers'),
                style: Theme.of(context).textTheme.titleMedium),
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
                            onPressed: locked
                                ? null
                                : () => unawaited(
                                    _claim((offer['id'] ?? '').toString())),
                            child: Text(_t('claim_action')),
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
          if (_passes.isEmpty)
            Text(_t('empty_passes'),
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
        ],
      ),
    );
  }
}
