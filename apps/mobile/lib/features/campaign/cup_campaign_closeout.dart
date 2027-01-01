import 'dart:convert';

import 'package:dama_mobile/core/cache/query_cache.dart';
import 'package:dama_mobile/core/network/api_config.dart';
import 'package:dama_mobile/features/campaign/cup_campaign_pass_scan_page.dart';
import 'package:dama_mobile/features/campaign/parse_cup_campaign_pass_code.dart';
import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;

class CupCampaignCloseout extends StatefulWidget {
  const CupCampaignCloseout({
    super.key,
    required this.accessToken,
    required this.config,
    required this.chrome,
    this.titleKey = 'redeem_closeout_title',
    this.showBlurb = true,
    this.codeController,
    this.onRedeemed,
  });

  final String accessToken;
  final ApiConfig config;
  final Map<String, dynamic> chrome;
  final String titleKey;
  final bool showBlurb;
  final TextEditingController? codeController;
  final Future<void> Function()? onRedeemed;

  @override
  State<CupCampaignCloseout> createState() => _CupCampaignCloseoutState();
}

class _CupCampaignCloseoutState extends State<CupCampaignCloseout> {
  late final TextEditingController _owned;
  late final TextEditingController _code;
  String _found = '';
  bool _verifying = false;
  bool _inFlight = false;

  String _t(String key) => ((widget.chrome[key] ?? '') as String).trim();

  String _join(List<String> parts) {
    final clean = parts.where((s) => s.trim().isNotEmpty).toList();
    final sep = _t('meta_separator');
    if (sep.isEmpty) return '';
    return clean.join(sep);
  }

  String _passStatus(String status) {
    if (status == 'used') return _t('pass_used');
    if (status == 'expired') return _t('pass_expired');
    if (status == 'active') return _t('pass_active');
    return '';
  }

  bool get _ready =>
      _t(widget.titleKey).isNotEmpty &&
      _t('redeem_closeout_title').isNotEmpty &&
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

  @override
  void initState() {
    super.initState();
    _owned = TextEditingController();
    _code = widget.codeController ?? _owned;
  }

  @override
  void dispose() {
    _owned.dispose();
    super.dispose();
  }

  void _toast(String key) {
    final msg = _t(key);
    if (msg.isEmpty || !mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));
  }

  String _errorKey(http.Response res) {
    try {
      final map = jsonDecode(res.body);
      final fromBody =
          map is Map ? (map['error_key'] ?? '').toString().trim() : '';
      if (fromBody.isNotEmpty) return fromBody;
    } catch (_) {}
    return '';
  }

  Future<void> _verify([String? override]) async {
    final parsed = parseCupCampaignPassCode(override ?? _code.text);
    if (parsed == null) {
      _toast('err_code');
      return;
    }
    if (_verifying || _inFlight) return;
    _inFlight = true;
    setState(() {
      _verifying = true;
      _code.text = parsed;
    });
    try {
      final lookup = await http.get(
        Uri.parse('${widget.config.restUrl}/cup-campaigns/passes/lookup')
            .replace(queryParameters: {'code': parsed}),
        headers: {'Authorization': 'Bearer ${widget.accessToken}'},
      );
      if (!mounted) return;
      if (lookup.statusCode >= 300) {
        _toast(_errorKey(lookup));
        return;
      }
      final pass = (jsonDecode(lookup.body) as Map)['pass'] as Map?;
      final status = (pass?['status'] ?? '').toString().trim();
      setState(() {
        _found = _join([
          (pass?['title'] ?? '').toString(),
          _passStatus(status),
          (pass?['code'] ?? '').toString(),
        ]);
      });
      if (status == 'used') {
        _toast('redeem_used');
        return;
      }
      if (status == 'expired') {
        _toast('redeem_expired');
        return;
      }
      if (status != 'active') {
        _toast('redeem_missing');
        return;
      }
      final redeem = await http.post(
        Uri.parse('${widget.config.restUrl}/cup-campaigns/passes/redeem'),
        headers: {
          'Authorization': 'Bearer ${widget.accessToken}',
          'Content-Type': 'application/json',
        },
        body: jsonEncode({'code': parsed}),
      );
      if (!mounted) return;
      if (redeem.statusCode >= 300) {
        _toast(_errorKey(redeem));
        return;
      }
      _toast('redeem_ok');
      QueryCache.invalidatePrefix(CacheKeys.cupCampaigns);
      setState(() {
        _code.clear();
        _found = '';
      });
      await widget.onRedeemed?.call();
    } finally {
      _inFlight = false;
      if (mounted) {
        setState(() => _verifying = false);
      }
    }
  }

  Future<void> _scan() async {
    final code = await Navigator.of(context).push<String>(
      MaterialPageRoute(
        builder: (_) => CupCampaignPassScanPage(chrome: widget.chrome),
      ),
    );
    if (!mounted || code == null || code.trim().isEmpty) return;
    setState(() => _code.text = code);
    await _verify(code);
  }

  @override
  Widget build(BuildContext context) {
    if (!_ready) return const SizedBox.shrink();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(_t(widget.titleKey),
            style: Theme.of(context).textTheme.titleMedium),
        if (widget.showBlurb) ...[
          const SizedBox(height: 8),
          Text(_t('redeem_closeout_blurb')),
        ],
        const SizedBox(height: 8),
        TextField(
          controller: _code,
          enabled: !_verifying,
          textCapitalization: TextCapitalization.characters,
          autocorrect: false,
          enableSuggestions: false,
          style: const TextStyle(fontFamily: 'monospace', letterSpacing: 1.5),
          decoration: InputDecoration(
            labelText: _t('redeem_code_label'),
            hintText: _t('redeem_code_placeholder').isEmpty
                ? null
                : _t('redeem_code_placeholder'),
            helperText: _t('redeem_code_blurb').isEmpty
                ? null
                : _t('redeem_code_blurb'),
            helperMaxLines: 4,
            floatingLabelBehavior: FloatingLabelBehavior.always,
            border: const OutlineInputBorder(),
          ),
          onChanged: (value) {
            final upper = value.toUpperCase();
            if (upper != value) {
              _code.value = _code.value.copyWith(
                text: upper,
                selection: TextSelection.collapsed(offset: upper.length),
              );
            }
            // Verify stays disabled until the field rebuilds with a code.
            setState(() {});
          },
        ),
        const SizedBox(height: 8),
        Wrap(
          spacing: 8,
          children: [
            OutlinedButton.icon(
              onPressed: _verifying ? null : _scan,
              icon: const Icon(Icons.qr_code_scanner),
              label: Text(_t('redeem_scan')),
            ),
            FilledButton(
              onPressed: _verifying || _code.text.trim().isEmpty
                  ? null
                  : () => _verify(),
              child: Text(
                  _verifying ? _t('redeem_verifying') : _t('redeem_verify')),
            ),
          ],
        ),
        if (_found.isNotEmpty) ...[
          const SizedBox(height: 8),
          Text(_found),
        ],
      ],
    );
  }
}
