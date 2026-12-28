import 'dart:async';
import 'dart:convert';

import 'package:dama_mobile/core/network/api_config.dart';
import 'package:dama_mobile/core/theme/dama_theme.dart';
import 'package:dama_mobile/features/notifications/notification_href_nav.dart';
import 'package:dama_mobile/features/notifications/notification_inbox_live.dart';
import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;

class ArenaWinRewardsCard extends StatefulWidget {
  const ArenaWinRewardsCard({
    super.key,
    required this.accessToken,
    required this.config,
    this.compact = false,
    this.entityKind = '',
    this.entityId = '',
    this.currency = '',
  });

  final String accessToken;
  final ApiConfig config;
  final bool compact;
  final String entityKind;
  final String entityId;
  final String currency;

  @override
  State<ArenaWinRewardsCard> createState() => _ArenaWinRewardsCardState();
}

class _ArenaWinRewardsCardState extends State<ArenaWinRewardsCard> {
  Map<String, dynamic>? _chrome;
  Map<String, dynamic>? _summary;
  double _wallet = 0;
  Timer? _refresh;
  StreamSubscription<void>? _live;

  @override
  void initState() {
    super.initState();
    _load();
    _refresh = Timer.periodic(const Duration(seconds: 8), (_) {
      if (mounted) unawaited(_load());
    });
    // Cup points and Arena wins land after the board ends. Reload on that ping
    // instead of waiting for the next 8s poll.
    _live = NotificationInboxLive.changes.listen((_) {
      if (mounted) unawaited(_load());
    });
  }

  @override
  void dispose() {
    _refresh?.cancel();
    unawaited(_live?.cancel());
    super.dispose();
  }

  Future<void> _load() async {
    try {
      final params = <String, String>{};
      if (widget.entityKind.trim().isNotEmpty &&
          widget.entityId.trim().isNotEmpty) {
        params['entity_kind'] = widget.entityKind.trim();
        params['entity_id'] = widget.entityId.trim();
      }
      if (widget.currency.trim().isNotEmpty) {
        params['currency'] = widget.currency.trim();
      }
      final res = await http.get(
        Uri.parse('${widget.config.restUrl}/me/arena-win-rewards').replace(
          queryParameters: params.isEmpty ? null : params,
        ),
        headers: {'Authorization': 'Bearer ${widget.accessToken}'},
      );
      if (!mounted || res.statusCode >= 300) return;
      final map = jsonDecode(res.body) as Map<String, dynamic>;
      final chrome = map['chrome'] as Map<String, dynamic>?;
      if (!_chromeReady(chrome)) return;
      setState(() {
        _chrome = chrome;
        _summary = map['summary'] as Map<String, dynamic>?;
        _wallet = (map['wallet_balance'] as num?)?.toDouble() ?? 0;
      });
    } catch (_) {}
  }

  bool _chromeReady(Map<String, dynamic>? chrome) {
    if (chrome == null) return false;
    const keys = <String>[
      'card_title',
      'card_blurb',
      'lobby_title',
      'account_gate_label',
      'cup_gate_label',
      'wins_progress_fmt',
      'wins_left_fmt',
      'rate_fmt',
      'eligible_wins_label',
      'pending_cup_label',
      'pending_settle_label',
      'settled_label',
      'wallet_label',
      'threshold_label',
      'threshold_left_fmt',
      'withdrawal_ready',
      'action_join_arena',
      'action_continue_arena',
      'action_open_wallet',
      'join_href',
      'wallet_href',
      'continue_official_href_fmt',
      'continue_community_href_fmt',
      'status_locked',
      'status_cup_gate',
      'status_cleared',
      'status_pending_settle',
      'status_settled',
      'status_no_reward',
      'status_off',
      'program_off',
      'empty_state',
    ];
    for (final key in keys) {
      if (((chrome[key] as String?) ?? '').trim().isEmpty) return false;
    }
    return true;
  }

  String _s(String key) => ((_chrome?[key] as String?) ?? '').trim();

  String _fmt(String key, Map<String, String> pairs) {
    var out = _s(key);
    pairs.forEach((k, v) {
      out = out.replaceAll('{$k}', v);
    });
    return out.trim();
  }

  String _statusText(String status) {
    switch (status) {
      case 'locked':
        return _s('status_locked');
      case 'cup_gate':
        return _s('status_cup_gate');
      case 'cleared':
        return _s('status_cleared');
      case 'pending_settle':
        return _s('status_pending_settle');
      case 'settled':
        return _s('status_settled');
      case 'no_reward':
        return _s('status_no_reward');
      case 'empty':
        return _s('empty_state');
      case 'off':
        final off = _s('status_off');
        return off.isNotEmpty ? off : _s('program_off');
      default:
        return '';
    }
  }

  @override
  Widget build(BuildContext context) {
    final summary = _summary;
    if (summary == null || _chrome == null) {
      return const SizedBox.shrink();
    }
    if (widget.compact &&
        widget.entityId.trim().isNotEmpty &&
        ((summary['cup_entity_id'] as String?) ?? '').trim() !=
            widget.entityId.trim()) {
      return const SizedBox.shrink();
    }
    final tokens = Theme.of(context).extension<DamaColors>()!;
    final currency = ((summary['currency'] as String?) ?? '').trim();
    final threshold = (summary['threshold'] as num?)?.toDouble() ?? 0;
    final accountWins = (summary['account_wins'] as num?)?.toInt() ?? 0;
    final unlock = (summary['account_unlock_wins'] as num?)?.toInt() ?? 0;
    final accountLeft = (summary['account_wins_left'] as num?)?.toInt() ?? 0;
    final cupWins = (summary['cup_wins'] as num?)?.toInt() ?? 0;
    final cupGate = (summary['cup_gate_wins'] as num?)?.toInt() ?? 0;
    final cupLeft = (summary['cup_wins_left'] as num?)?.toInt() ?? 0;
    final unlocked = summary['account_unlocked'] == true;
    final cupCleared = summary['cup_gate_cleared'] == true;
    final status = ((summary['status'] as String?) ?? '').trim();
    final statusText = _statusText(status);
    final leftMoney = (threshold - _wallet) < 0 ? 0.0 : (threshold - _wallet);
    final liveCup =
        ((summary['cup_entity_id'] as String?) ?? '').trim().isNotEmpty &&
            summary['cup_finished'] != true;
    final programOn = summary['enabled'] == true;
    final walletReady = programOn && threshold > 0 && _wallet >= threshold;
    return Container(
      margin: EdgeInsets.only(top: widget.compact ? 12 : 0, bottom: 12),
      decoration: BoxDecoration(
        color: tokens.card,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: tokens.borderSubtle),
      ),
      clipBehavior: Clip.antiAlias,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Container(
            height: 6,
            decoration: const BoxDecoration(
              gradient: LinearGradient(
                colors: [Color(0xFF900C3F), Color(0xFF580018)],
              ),
            ),
          ),
          Padding(
            padding: const EdgeInsets.all(12),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  widget.compact ? _s('lobby_title') : _s('card_title'),
                  style: const TextStyle(fontWeight: FontWeight.w600),
                ),
                if (!widget.compact && _s('card_blurb').isNotEmpty) ...[
                  const SizedBox(height: 4),
                  Text(_s('card_blurb'),
                      style: TextStyle(
                          color: tokens.onSurfaceMuted, fontSize: 13)),
                ],
                if (statusText.isNotEmpty) ...[
                  const SizedBox(height: 6),
                  Text(statusText,
                      style: TextStyle(
                          color: tokens.onSurfaceMuted, fontSize: 13)),
                ],
                const SizedBox(height: 10),
                if (widget.compact)
                  _compactTwoCol(
                    summary,
                    tokens,
                    currency,
                    accountWins,
                    unlock,
                    accountLeft,
                    cupWins,
                    cupGate,
                    cupLeft,
                    unlocked,
                    cupCleared,
                  )
                else ...[
                  Text(_s('account_gate_label'),
                      style: TextStyle(
                          color: tokens.onSurfaceMuted, fontSize: 12)),
                  Text(_fmt('wins_progress_fmt',
                      {'done': '$accountWins', 'need': '$unlock'})),
                  const SizedBox(height: 6),
                  _bar(accountWins, unlock),
                  if (!unlocked)
                    Text(
                      _fmt('wins_left_fmt', {'left': '$accountLeft'}),
                      style:
                          TextStyle(color: tokens.onSurfaceMuted, fontSize: 12),
                    ),
                  if ((summary['cup_entity_id'] as String?)
                          ?.trim()
                          .isNotEmpty ==
                      true) ...[
                    const SizedBox(height: 10),
                    Text(_s('cup_gate_label'),
                        style: TextStyle(
                            color: tokens.onSurfaceMuted, fontSize: 12)),
                    Text(((summary['cup_title'] as String?) ?? '').trim()),
                    Text(_fmt('wins_progress_fmt',
                        {'done': '$cupWins', 'need': '$cupGate'})),
                    const SizedBox(height: 6),
                    _bar(cupWins, cupGate),
                    if (!cupCleared)
                      Text(
                        _fmt('wins_left_fmt', {'left': '$cupLeft'}),
                        style: TextStyle(
                            color: tokens.onSurfaceMuted, fontSize: 12),
                      ),
                  ],
                  const SizedBox(height: 10),
                  Text(_fmt('rate_fmt', {
                    'rate': ((summary['rate'] as num?) ?? 0).toStringAsFixed(2),
                    'currency': currency,
                  })),
                  Text(
                      '${_s('eligible_wins_label')} ${(summary['eligible_wins'] as num?)?.toInt() ?? 0}'),
                  if (_s('limits_title').isNotEmpty &&
                      _s('unlimited_label').isNotEmpty &&
                      _s('same_opponent_fmt').isNotEmpty &&
                      _s('min_moves_fmt').isNotEmpty &&
                      summary['same_opponent_limit'] is num &&
                      summary['same_opponent_unlimited'] is bool &&
                      summary['min_moves'] is num &&
                      summary['min_moves_unlimited'] is bool) ...[
                    const SizedBox(height: 8),
                    Text(_s('limits_title'),
                        style: TextStyle(
                            color: tokens.onSurfaceMuted, fontSize: 12)),
                    if (summary['max_paid_wins'] is num &&
                        summary['max_paid_wins_unlimited'] is bool &&
                        _s('max_paid_wins_fmt').isNotEmpty &&
                        _s('max_reward_fmt').isNotEmpty) ...[
                      Text(_fmt('max_paid_wins_fmt', {
                        'value': summary['max_paid_wins_unlimited'] == true
                            ? _s('unlimited_label')
                            : '${(summary['max_paid_wins'] as num?)?.toInt() ?? 0}',
                      })),
                      Text(_fmt('max_reward_fmt', {
                        'value': summary['max_reward_unlimited'] == true
                            ? _s('unlimited_label')
                            : ((summary['max_reward'] as String?) ?? '')
                                    .trim()
                                    .isEmpty
                                ? '0.00'
                                : ((summary['max_reward'] as String?) ?? '')
                                    .trim(),
                        'currency': currency,
                      })),
                    ],
                    Text(_fmt('same_opponent_fmt', {
                      'value': summary['same_opponent_unlimited'] == true
                          ? _s('unlimited_label')
                          : '${(summary['same_opponent_limit'] as num?)?.toInt() ?? 0}',
                    })),
                    Text(_fmt('min_moves_fmt', {
                      'value': summary['min_moves_unlimited'] == true
                          ? _s('unlimited_label')
                          : '${(summary['min_moves'] as num?)?.toInt() ?? 0}',
                    })),
                  ],
                  Text(
                    '${_s('pending_cup_label')} ${((summary['pending_cup_amount'] as num?) ?? 0).toStringAsFixed(2)} $currency',
                    style:
                        TextStyle(color: tokens.onSurfaceMuted, fontSize: 13),
                  ),
                ],
                if (!widget.compact) ...[
                  Text(
                    '${_s('pending_settle_label')} ${((summary['pending_settle_amount'] as num?) ?? 0).toStringAsFixed(2)} $currency',
                    style:
                        TextStyle(color: tokens.onSurfaceMuted, fontSize: 13),
                  ),
                  Text(
                    '${_s('settled_label')} ${((summary['settled_amount'] as num?) ?? 0).toStringAsFixed(2)} $currency',
                    style:
                        TextStyle(color: tokens.onSurfaceMuted, fontSize: 13),
                  ),
                  const SizedBox(height: 8),
                  Text(
                      '${_s('wallet_label')} ${_wallet.toStringAsFixed(2)} $currency'),
                  if (programOn) ...[
                    Text(
                      '${_s('threshold_label')} ${threshold.toStringAsFixed(2)} $currency',
                      style:
                          TextStyle(color: tokens.onSurfaceMuted, fontSize: 13),
                    ),
                    const SizedBox(height: 6),
                    _bar(_wallet, threshold <= 0 ? 1 : threshold),
                    if (threshold > 0 && _wallet < threshold)
                      Text(
                        _fmt('threshold_left_fmt', {
                          'amount': leftMoney.toStringAsFixed(2),
                          'currency': currency,
                        }),
                        style: TextStyle(
                            color: tokens.onSurfaceMuted, fontSize: 12),
                      )
                    else if (_s('withdrawal_ready').isNotEmpty)
                      Text(
                        _s('withdrawal_ready'),
                        style: TextStyle(
                            color: tokens.onSurfaceMuted, fontSize: 12),
                      ),
                  ],
                  const SizedBox(height: 10),
                  Align(
                    alignment: Alignment.centerLeft,
                    child: DecoratedBox(
                      decoration: BoxDecoration(
                        gradient: const LinearGradient(
                          colors: [Color(0xFF900C3F), Color(0xFF580018)],
                        ),
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: TextButton(
                        onPressed: () {
                          final cupId =
                              ((summary['cup_entity_id'] as String?) ?? '')
                                  .trim();
                          final cupKind =
                              ((summary['cup_entity_kind'] as String?) ?? '')
                                  .trim();
                          final continueFmt = cupKind == 'event'
                              ? _s('continue_community_href_fmt')
                              : _s('continue_official_href_fmt');
                          final continueHref = liveCup &&
                                  cupId.isNotEmpty &&
                                  continueFmt.isNotEmpty
                              ? continueFmt.replaceAll(
                                  '{id}', Uri.encodeComponent(cupId))
                              : '';
                          final href = walletReady && !liveCup
                              ? _s('wallet_href')
                              : (liveCup ? continueHref : _s('join_href'));
                          if (href.isEmpty) return;
                          navigateNotificationHref(
                            context,
                            href: href,
                            accessToken: widget.accessToken,
                          );
                        },
                        child: Text(
                          walletReady && !liveCup
                              ? _s('action_open_wallet')
                              : (liveCup
                                  ? _s('action_continue_arena')
                                  : _s('action_join_arena')),
                          style: const TextStyle(color: Colors.white),
                        ),
                      ),
                    ),
                  ),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _compactTwoCol(
    Map<String, dynamic> summary,
    DamaColors tokens,
    String currency,
    int accountWins,
    int unlock,
    int accountLeft,
    int cupWins,
    int cupGate,
    int cupLeft,
    bool unlocked,
    bool cupCleared,
  ) {
    final muted = TextStyle(color: tokens.onSurfaceMuted, fontSize: 12);
    final pendingStyle = TextStyle(color: tokens.onSurfaceMuted, fontSize: 13);
    final limitsReady = _s('limits_title').isNotEmpty &&
        _s('unlimited_label').isNotEmpty &&
        _s('same_opponent_fmt').isNotEmpty &&
        _s('min_moves_fmt').isNotEmpty &&
        summary['same_opponent_limit'] is num &&
        summary['same_opponent_unlimited'] is bool &&
        summary['min_moves'] is num &&
        summary['min_moves_unlimited'] is bool;
    final maxLimitsReady = limitsReady &&
        summary['max_paid_wins'] is num &&
        summary['max_paid_wins_unlimited'] is bool &&
        _s('max_paid_wins_fmt').isNotEmpty &&
        _s('max_reward_fmt').isNotEmpty;
    Widget cell(Widget child) => Expanded(child: child);
    Widget pair(Widget left, Widget? right) {
      return Padding(
        padding: const EdgeInsets.only(bottom: 8),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            cell(left),
            const SizedBox(width: 12),
            cell(right ?? const SizedBox.shrink()),
          ],
        ),
      );
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        pair(
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(_s('account_gate_label'), style: muted),
              Text(_fmt('wins_progress_fmt',
                  {'done': '$accountWins', 'need': '$unlock'})),
              const SizedBox(height: 6),
              _bar(accountWins, unlock),
            ],
          ),
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(_s('cup_gate_label'), style: muted),
              if (((summary['cup_title'] as String?) ?? '').trim().isNotEmpty)
                Text(((summary['cup_title'] as String?) ?? '').trim()),
              Text(_fmt('wins_progress_fmt',
                  {'done': '$cupWins', 'need': '$cupGate'})),
              const SizedBox(height: 6),
              _bar(cupWins, cupGate),
            ],
          ),
        ),
        pair(
          !unlocked
              ? Text(_fmt('wins_left_fmt', {'left': '$accountLeft'}),
                  style: muted)
              : (!cupCleared
                  ? Text(_fmt('wins_left_fmt', {'left': '$cupLeft'}),
                      style: muted)
                  : Text(
                      '${_s('eligible_wins_label')} ${(summary['eligible_wins'] as num?)?.toInt() ?? 0}',
                      style: muted,
                    )),
          Text(
            _fmt('rate_fmt', {
              'rate': ((summary['rate'] as num?) ?? 0).toStringAsFixed(2),
              'currency': currency,
            }),
          ),
        ),
        pair(
          !unlocked || !cupCleared
              ? Text(
                  '${_s('eligible_wins_label')} ${(summary['eligible_wins'] as num?)?.toInt() ?? 0}',
                  style: muted,
                )
              : Text(
                  '${_s('pending_cup_label')} ${((summary['pending_cup_amount'] as num?) ?? 0).toStringAsFixed(2)} $currency',
                  style: pendingStyle,
                ),
          !unlocked || !cupCleared
              ? Text(
                  '${_s('pending_cup_label')} ${((summary['pending_cup_amount'] as num?) ?? 0).toStringAsFixed(2)} $currency',
                  style: pendingStyle,
                )
              : null,
        ),
        if (limitsReady) ...[
          Padding(
            padding: const EdgeInsets.only(bottom: 8),
            child: Text(_s('limits_title'), style: muted),
          ),
          if (maxLimitsReady)
            pair(
              Text(_fmt('max_paid_wins_fmt', {
                'value': summary['max_paid_wins_unlimited'] == true
                    ? _s('unlimited_label')
                    : '${(summary['max_paid_wins'] as num?)?.toInt() ?? 0}',
              })),
              Text(_fmt('max_reward_fmt', {
                'value': summary['max_reward_unlimited'] == true
                    ? _s('unlimited_label')
                    : ((summary['max_reward'] as String?) ?? '').trim().isEmpty
                        ? '0.00'
                        : ((summary['max_reward'] as String?) ?? '').trim(),
                'currency': currency,
              })),
            ),
          pair(
            Text(_fmt('same_opponent_fmt', {
              'value': summary['same_opponent_unlimited'] == true
                  ? _s('unlimited_label')
                  : '${(summary['same_opponent_limit'] as num?)?.toInt() ?? 0}',
            })),
            Text(_fmt('min_moves_fmt', {
              'value': summary['min_moves_unlimited'] == true
                  ? _s('unlimited_label')
                  : '${(summary['min_moves'] as num?)?.toInt() ?? 0}',
            })),
          ),
        ],
        if (summary['cup_finished'] == true)
          pair(
            Text(
              '${_s('pending_settle_label')} ${((summary['pending_settle_amount'] as num?) ?? 0).toStringAsFixed(2)} $currency',
              style: pendingStyle,
            ),
            Text(
              '${_s('settled_label')} ${((summary['settled_amount'] as num?) ?? 0).toStringAsFixed(2)} $currency',
              style: pendingStyle,
            ),
          ),
      ],
    );
  }

  Widget _bar(num value, num max) {
    final pct = max <= 0 ? 0.0 : (value / max).clamp(0, 1).toDouble();
    return ClipRRect(
      borderRadius: BorderRadius.circular(99),
      child: SizedBox(
        height: 8,
        child: Stack(
          children: [
            Container(
                color: Theme.of(context).extension<DamaColors>()!.borderSubtle),
            FractionallySizedBox(
              widthFactor: pct,
              child: Container(
                decoration: const BoxDecoration(
                  gradient: LinearGradient(
                    colors: [Color(0xFF900C3F), Color(0xFF580018)],
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
