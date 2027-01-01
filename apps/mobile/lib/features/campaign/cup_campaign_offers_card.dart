import 'dart:async';
import 'dart:convert';

import 'package:dama_mobile/core/cache/query_cache.dart';
import 'package:dama_mobile/core/network/api_config.dart';
import 'package:dama_mobile/core/theme/dama_theme.dart';
import 'package:dama_mobile/core/ui/shimmer_skeletons.dart';
import 'package:dama_mobile/features/campaign/cup_offers_page.dart';
import 'package:dama_mobile/features/notifications/notification_inbox_live.dart';
import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;

class CupCampaignOffersCard extends StatefulWidget {
  const CupCampaignOffersCard({
    super.key,
    required this.accessToken,
    required this.config,
  });

  final String accessToken;
  final ApiConfig config;

  @override
  State<CupCampaignOffersCard> createState() => _CupCampaignOffersCardState();
}

class _CupCampaignOffersCardState extends State<CupCampaignOffersCard> {
  Map<String, dynamic>? _chrome;
  List<dynamic> _passes = const [];
  bool _enabled = false;
  bool _loaded = false;
  Timer? _refresh;
  StreamSubscription<void>? _live;

  String get _cacheKey =>
      CacheKeys.cupCampaign(widget.accessToken, 'offers-card');

  @override
  void initState() {
    super.initState();
    final cached = QueryCache.read<Map<String, Object?>>(
      _cacheKey,
      allowStale: true,
    );
    if (cached != null) {
      _chrome = cached['chrome'] as Map<String, dynamic>?;
      _passes = cached['passes'] as List<dynamic>;
      _enabled = cached['enabled'] as bool;
      _loaded = true;
    }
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

  String _t(String key) => ((_chrome?[key] ?? '') as String).trim();

  String _join(List<String> parts) {
    final clean = parts.where((s) => s.trim().isNotEmpty).toList();
    final sep = _t('meta_separator');
    if (sep.isEmpty) return '';
    return clean.join(sep);
  }

  bool get _ready =>
      _t('card_title').isNotEmpty &&
      _t('card_blurb').isNotEmpty &&
      _t('player_offers_title').isNotEmpty &&
      _t('view_offers').isNotEmpty &&
      _t('empty_player_passes').isNotEmpty &&
      _t('meta_separator').isNotEmpty &&
      _t('list_page_size').isNotEmpty;

  int get _pageSize => int.tryParse(_t('list_page_size')) ?? 0;

  Future<void> _load() async {
    try {
      final chromeRes = await http.get(
        Uri.parse('${widget.config.restUrl}/public/cup-campaign-chrome'),
      );
      if (chromeRes.statusCode < 300) {
        final chromeMap = jsonDecode(chromeRes.body);
        if (chromeMap is Map) {
          _chrome = Map<String, dynamic>.from(chromeMap);
        }
      }
      final pageSize = _pageSize;
      if (pageSize < 1) {
        if (mounted) setState(() => _loaded = true);
        return;
      }
      final res = await http.get(
        Uri.parse('${widget.config.restUrl}/me/cup-campaign-passes').replace(
          queryParameters: {
            'skip': '0',
            'limit': '$pageSize',
            'status': 'active',
          },
        ),
        headers: {'Authorization': 'Bearer ${widget.accessToken}'},
      );
      if (!mounted) return;
      if (res.statusCode >= 300) {
        setState(() => _loaded = true);
        return;
      }
      final map = jsonDecode(res.body) as Map<String, dynamic>;
      setState(() {
        _chrome = map['chrome'] as Map<String, dynamic>?;
        _passes = (map['passes'] as List<dynamic>? ?? const []);
        _enabled = map['enabled'] == true;
        _loaded = true;
      });
      QueryCache.write(_cacheKey, <String, Object?>{
        'chrome': _chrome,
        'passes': _passes,
        'enabled': _enabled,
      });
    } catch (_) {
      if (mounted) setState(() => _loaded = true);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (!_loaded) {
      return const Padding(
        padding: EdgeInsets.only(top: 12),
        child: CupCampaignOffersCardSkeleton(),
      );
    }
    if (!_ready || !_enabled) return const SizedBox.shrink();
    final tokens = damaColorsOf(context);
    final active = _passes
        .whereType<Map<String, dynamic>>()
        .where((p) => (p['status'] ?? '') == 'active')
        .take(3)
        .toList();
    final destTitle = _t('player_offers_title');
    return Container(
      width: double.infinity,
      margin: const EdgeInsets.only(top: 12),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        border: Border.all(color: tokens.border),
        borderRadius: BorderRadius.circular(12),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(destTitle, style: Theme.of(context).textTheme.titleMedium),
          const SizedBox(height: 4),
          Text(_t('card_blurb'),
              style: TextStyle(color: tokens.onSurfaceMuted)),
          const SizedBox(height: 8),
          if (active.isEmpty)
            Text(_t('empty_player_passes'),
                style: TextStyle(color: tokens.onSurfaceMuted))
          else
            ...active.map(
              (pass) => Padding(
                padding: const EdgeInsets.only(bottom: 6),
                child: Text(
                  _join([
                    (pass['title'] ?? '').toString(),
                    (pass['sponsor_name'] ?? '').toString(),
                    (pass['code'] ?? '').toString(),
                  ]),
                ),
              ),
            ),
          const SizedBox(height: 8),
          if (_t('view_offers').isNotEmpty)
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
              child: Text(_t('view_offers')),
            ),
        ],
      ),
    );
  }
}
