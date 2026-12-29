import 'dart:convert';

import 'package:dama_mobile/core/network/api_config.dart';
import 'package:dama_mobile/features/campaign/cup_campaign_closeout.dart';
import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;

class CupCampaignRedeemPage extends StatefulWidget {
  const CupCampaignRedeemPage({
    super.key,
    required this.accessToken,
    required this.config,
  });

  final String accessToken;
  final ApiConfig config;

  @override
  State<CupCampaignRedeemPage> createState() => _CupCampaignRedeemPageState();
}

class _CupCampaignRedeemPageState extends State<CupCampaignRedeemPage> {
  Map<String, dynamic>? _chrome;
  bool _platformEnabled = false;

  String _t(String key) => ((_chrome?[key] ?? '') as String).trim();

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final flagsRes = await http.get(
        Uri.parse('${ApiConfig.baseUrl}/api/v1/feature-flags'),
      );
      var enabled = false;
      if (flagsRes.statusCode < 300) {
        final flags = jsonDecode(flagsRes.body);
        if (flags is Map) {
          enabled = flags['cupCampaignEnabled'] == true ||
              flags['cup_campaign_enabled'] == true;
        }
      }
      if (!enabled) {
        if (!mounted) return;
        setState(() {
          _platformEnabled = false;
          _chrome = null;
        });
        return;
      }
      final chromeRes = await http.get(
        Uri.parse('${ApiConfig.baseUrl}/api/v1/public/cup-campaign-chrome'),
      );
      if (!mounted) return;
      if (chromeRes.statusCode >= 300) {
        setState(() {
          _platformEnabled = true;
          _chrome = null;
        });
        return;
      }
      final map = jsonDecode(chromeRes.body);
      setState(() {
        _platformEnabled = true;
        _chrome = map is Map ? Map<String, dynamic>.from(map) : null;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _platformEnabled = false;
        _chrome = null;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final title = _t('redeem_closeout_title');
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
    if (!_platformEnabled || _chrome == null || !ready) {
      return Scaffold(appBar: AppBar(), body: const SizedBox.shrink());
    }
    return Scaffold(
      appBar: AppBar(title: Text(title)),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          CupCampaignCloseout(
            accessToken: widget.accessToken,
            config: widget.config,
            chrome: _chrome!,
          ),
        ],
      ),
    );
  }
}
