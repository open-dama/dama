import 'dart:async';
import 'dart:convert';

import 'package:dama_mobile/core/network/api_config.dart';
import 'package:dama_mobile/core/theme/dama_theme.dart';
import 'package:dama_mobile/core/ui/shimmer_skeletons.dart';
import 'package:dama_mobile/features/campaign/cup_campaign_social.dart';
import 'package:dama_mobile/features/campaign/cup_offers_page.dart';
import 'package:dama_mobile/features/notifications/notification_inbox_live.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:http/http.dart' as http;

class CupCampaignLobbyStrip extends StatefulWidget {
  const CupCampaignLobbyStrip({
    super.key,
    required this.accessToken,
    required this.config,
    required this.entityKind,
    required this.entityId,
    this.shareUrl = '',
    this.userId = '',
  });

  final String accessToken;
  final ApiConfig config;
  final String entityKind;
  final String entityId;
  final String shareUrl;
  final String userId;

  @override
  State<CupCampaignLobbyStrip> createState() => _CupCampaignLobbyStripState();
}

class _CupCampaignLobbyStripState extends State<CupCampaignLobbyStrip> {
  Map<String, dynamic>? _data;
  Timer? _refresh;
  StreamSubscription<void>? _live;

  @override
  void initState() {
    super.initState();
    _load();
    _refresh = Timer.periodic(const Duration(seconds: 8), (_) {
      if (mounted) unawaited(_load());
    });
    _live = NotificationInboxLive.changes.listen((_) {
      if (mounted) unawaited(_load());
    });
  }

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
    super.dispose();
  }

  Map<String, dynamic>? get _chrome =>
      _data?['chrome'] as Map<String, dynamic>?;

  String _t(String key) => ((_chrome?[key] ?? '') as String).trim();

  bool get _ready =>
      _data?['enabled'] == true &&
      _t('lobby_title').isNotEmpty &&
      _t('view_offers').isNotEmpty &&
      _t('view_passes').isNotEmpty &&
      _t('progress_fmt').isNotEmpty &&
      _t('progress_ready').isNotEmpty;

  Future<void> _load() async {
    final kind = widget.entityKind.trim();
    final id = widget.entityId.trim();
    if (kind.isEmpty || id.isEmpty) return;
    try {
      final res = await http.get(
        Uri.parse('${widget.config.restUrl}/cup-campaigns/$kind/$id'),
        headers: {'Authorization': 'Bearer ${widget.accessToken}'},
      );
      if (!mounted || res.statusCode >= 300) return;
      setState(() => _data = jsonDecode(res.body) as Map<String, dynamic>);
    } catch (_) {}
  }

  String _fmt(String template, Map<String, String> pairs) {
    var out = template;
    pairs.forEach((k, v) {
      out = out.replaceAll('{$k}', v);
    });
    return out.trim();
  }

  @override
  Widget build(BuildContext context) {
    if (!_ready) return const SizedBox.shrink();
    final tokens = damaColorsOf(context);
    final campaign = _data?['campaign'] as Map<String, dynamic>? ?? const {};
    final offers = (_data?['offers'] as List<dynamic>? ?? const [])
        .whereType<Map<String, dynamic>>()
        .toList();
    final wins = (_data?['wins'] as num?)?.toInt();
    final balance = (_data?['balance'] as num?)?.toInt();
    if (wins == null) return const SizedBox.shrink();
    Map<String, dynamic>? next;
    for (final offer in offers) {
      final need = (offer['milestone_wins'] as num?)?.toInt();
      if (need != null && need > wins) {
        next = offer;
        break;
      }
    }
    final ready = offers.any((offer) {
      final need = (offer['milestone_wins'] as num?)?.toInt();
      return need != null && need > 0 && wins >= need;
    });
    final nextNeed = (next?['milestone_wins'] as num?)?.toInt();
    final progress = next != null && nextNeed != null
        ? _fmt(_t('progress_fmt'), {
            'done': '$wins',
            'need': '$nextNeed',
            'offer': (next['title'] ?? '').toString(),
          })
        : (ready ? _t('progress_ready') : '');
    return Container(
      width: double.infinity,
      margin: const EdgeInsets.only(top: 8),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        border: Border.all(color: tokens.border),
        borderRadius: BorderRadius.circular(12),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(_t('lobby_title'),
              style: Theme.of(context).textTheme.titleSmall),
          if ((campaign['sponsor_logo_url'] ?? '').toString().trim().isNotEmpty)
            Padding(
              padding: const EdgeInsets.only(top: 8, bottom: 4),
              child: Image.network(
                (campaign['sponsor_logo_url'] ?? '').toString().trim(),
                width: 40,
                height: 40,
                fit: BoxFit.cover,
                loadingBuilder: (context, child, progress) {
                  if (progress == null) return child;
                  return const CupCampaignSponsorLogoSkeleton();
                },
                errorBuilder: (_, __, ___) => const SizedBox.shrink(),
              ),
            ),
          if ((campaign['sponsor_name'] ?? '').toString().trim().isNotEmpty)
            Text((campaign['sponsor_name'] ?? '').toString()),
          if ((campaign['sponsor_message'] ?? '').toString().trim().isNotEmpty)
            Text(
              (campaign['sponsor_message'] ?? '').toString(),
              style: TextStyle(color: tokens.onSurfaceMuted, fontSize: 12),
            ),
          if ((campaign['post_game_note'] ?? '').toString().trim().isNotEmpty)
            Text(
              (campaign['post_game_note'] ?? '').toString(),
              style: TextStyle(color: tokens.onSurfaceMuted, fontSize: 12),
            ),
          if (progress.isNotEmpty)
            Text(progress, style: TextStyle(color: tokens.gold)),
          if (campaign['points_enabled'] == true &&
              balance != null &&
              _t('almost_there_fmt').isNotEmpty)
            ...offers
                .where((offer) {
                  final need = (offer['points_cost'] as num?)?.toInt();
                  return need != null && need > balance;
                })
                .take(1)
                .map((offer) {
                  final need = (offer['points_cost'] as num).toInt();
                  return Text(
                    _fmt(_t('almost_there_fmt'), {
                      'left': '${need - balance}',
                      'symbol': (campaign['points_symbol'] ?? '').toString(),
                      'offer': (offer['title'] ?? '').toString(),
                    }),
                    style: TextStyle(color: tokens.gold),
                  );
                }),
          if (campaign['points_enabled'] == true &&
              campaign['points_per_win'] is num &&
              _t('points_per_win_fmt').isNotEmpty)
            Text(
              _fmt(_t('points_per_win_fmt'), {
                'points': '${campaign['points_per_win']}',
                'symbol': (campaign['points_symbol'] ?? '').toString(),
              }),
            ),
          if (ready && _t('post_game_unlocked').isNotEmpty)
            Text(_t('post_game_unlocked'),
                style: TextStyle(color: tokens.gold)),
          if (campaign['points_enabled'] == true && balance != null)
            Text(
              _fmt(_t('points_fmt'), {
                'balance': '$balance',
                'symbol': (campaign['points_symbol'] ?? '').toString(),
              }),
            ),
          CupCampaignSocialEarn(
            accessToken: widget.accessToken,
            entityKind: widget.entityKind,
            entityId: widget.entityId,
            chrome: _chrome ?? const {},
            links: (_data?['social'] as List<dynamic>?) ?? const [],
            fingerprint: cupMobileFingerprint(),
            onChanged: _load,
          ),
          Wrap(
            spacing: 8,
            children: [
              TextButton(
                onPressed: () async {
                  await Navigator.of(context).push(
                    MaterialPageRoute<void>(
                      builder: (_) => CupOffersPage(
                        accessToken: widget.accessToken,
                        config: widget.config,
                        entityKind: widget.entityKind,
                        entityId: widget.entityId,
                      ),
                    ),
                  );
                  if (mounted) unawaited(_load());
                },
                child: Text(_t('view_offers')),
              ),
              TextButton(
                onPressed: () async {
                  await Navigator.of(context).push(
                    MaterialPageRoute<void>(
                      builder: (_) => CupOffersPage(
                        accessToken: widget.accessToken,
                        config: widget.config,
                      ),
                    ),
                  );
                  if (mounted) unawaited(_load());
                },
                child: Text(_t('view_passes')),
              ),
            ],
          ),
          if (widget.userId.trim().isNotEmpty &&
              widget.shareUrl.trim().isNotEmpty &&
              _t('invite_copy').isNotEmpty) ...[
            if (_t('invite_blurb').isNotEmpty)
              Text(
                _t('invite_blurb'),
                style: TextStyle(color: tokens.onSurfaceMuted, fontSize: 12),
              ),
            TextButton(
              onPressed: () async {
                final base = widget.shareUrl.trim();
                final href =
                    '$base${base.contains('?') ? '&' : '?'}ref=${Uri.encodeComponent(widget.userId.trim())}';
                await Clipboard.setData(ClipboardData(text: href));
                if (!mounted) return;
                final copied = _t('copied');
                if (copied.isNotEmpty) {
                  ScaffoldMessenger.of(context)
                      .showSnackBar(SnackBar(content: Text(copied)));
                }
              },
              child: Text(_t('invite_copy')),
            ),
          ],
        ],
      ),
    );
  }
}
