import 'dart:async';
import 'dart:convert';

import 'package:dama_mobile/core/network/api_config.dart';
import 'package:dama_mobile/core/theme/dama_theme.dart';
import 'package:dama_mobile/features/campaign/cup_offers_page.dart';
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
      _t('card_blurb').isNotEmpty &&
      _t('view_offers').isNotEmpty &&
      _t('view_passes').isNotEmpty &&
      _t('empty_passes').isNotEmpty &&
      _t('meta_separator').isNotEmpty;

  Future<void> _load() async {
    try {
      final res = await http.get(
        Uri.parse('${widget.config.restUrl}/me/cup-campaign-passes'),
        headers: {'Authorization': 'Bearer ${widget.accessToken}'},
      );
      if (!mounted || res.statusCode >= 300) return;
      final map = jsonDecode(res.body) as Map<String, dynamic>;
      setState(() {
        _chrome = map['chrome'] as Map<String, dynamic>?;
        _passes = (map['passes'] as List<dynamic>? ?? const []);
        _enabled = map['enabled'] == true;
      });
    } catch (_) {}
  }

  @override
  Widget build(BuildContext context) {
    if (!_ready || !_enabled) return const SizedBox.shrink();
    final tokens = damaColorsOf(context);
    final active = _passes
        .whereType<Map<String, dynamic>>()
        .where((p) => (p['status'] ?? '') == 'active')
        .take(3)
        .toList();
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
          Text(_t('card_title'),
              style: Theme.of(context).textTheme.titleMedium),
          const SizedBox(height: 4),
          Text(_t('card_blurb'),
              style: TextStyle(color: tokens.onSurfaceMuted)),
          const SizedBox(height: 8),
          if (active.isEmpty)
            Text(_t('empty_passes'),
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
          TextButton(
            onPressed: () {
              Navigator.of(context).push(
                MaterialPageRoute<void>(
                  builder: (_) => CupOffersPage(
                    accessToken: widget.accessToken,
                    config: widget.config,
                  ),
                ),
              );
            },
            child: Text(_t('view_passes')),
          ),
        ],
      ),
    );
  }
}
