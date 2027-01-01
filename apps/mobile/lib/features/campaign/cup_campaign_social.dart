import 'dart:async';
import 'dart:convert';
import 'dart:ui' as ui;

import 'package:dama_mobile/core/cache/query_cache.dart';
import 'package:dama_mobile/core/geo/device_locate.dart';
import 'package:dama_mobile/core/network/api_config.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';
import 'package:url_launcher/url_launcher.dart';

String cupMobileFingerprint() {
  final views = ui.PlatformDispatcher.instance.views;
  final size = views.isEmpty ? Size.zero : views.first.physicalSize;
  final parts = [
    defaultTargetPlatform.name,
    ui.PlatformDispatcher.instance.locale.toLanguageTag(),
    '${size.width.round()}x${size.height.round()}',
    DateTime.now().timeZoneName,
    kIsWeb ? 'web' : 'mobile',
  ];
  final raw = parts.join('|');
  var h = 0;
  for (var i = 0; i < raw.length; i++) {
    h = (31 * h + raw.codeUnitAt(i)) & 0x7fffffff;
  }
  return 'mobile_${h.toRadixString(16)}_${raw.length}';
}

Future<String> cupMobileVisitorId() async {
  const key = 'dama_visitor_id';
  try {
    final prefs = await SharedPreferences.getInstance();
    final existing = (prefs.getString(key) ?? '').trim();
    if (existing.isNotEmpty) return existing;
    final next =
        'v_${DateTime.now().microsecondsSinceEpoch}_${cupMobileFingerprint()}';
    await prefs.setString(key, next);
    return next;
  } catch (_) {
    return '';
  }
}

class CupCampaignSocialEarn extends StatefulWidget {
  const CupCampaignSocialEarn({
    super.key,
    required this.accessToken,
    required this.entityKind,
    required this.entityId,
    required this.chrome,
    required this.links,
    required this.fingerprint,
    required this.onChanged,
  });

  final String accessToken;
  final String entityKind;
  final String entityId;
  final Map<String, dynamic> chrome;
  final List<dynamic> links;
  final String fingerprint;
  final VoidCallback onChanged;

  @override
  State<CupCampaignSocialEarn> createState() => _CupCampaignSocialEarnState();
}

class _CupCampaignSocialEarnState extends State<CupCampaignSocialEarn>
    with WidgetsBindingObserver {
  String _sessionId = '';
  String _activeKey = '';
  String _state = '';
  Timer? _poll;
  bool _busy = false;

  String _t(String key) => ((widget.chrome[key] ?? '') as String).trim();

  IconData _socialGlyph(String icon) {
    switch (icon) {
      case 'instagram':
        return Icons.camera_alt_outlined;
      case 'facebook':
        return Icons.facebook;
      case 'twitter':
        return Icons.alternate_email;
      case 'tiktok':
        return Icons.music_note;
      case 'youtube':
        return Icons.play_circle_outline;
      case 'linkedin':
        return Icons.work_outline;
      case 'telegram':
        return Icons.send;
      case 'whatsapp':
        return Icons.chat_outlined;
      default:
        return Icons.public;
    }
  }

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _poll?.cancel();
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed && _sessionId.isNotEmpty) {
      unawaited(_refresh());
    }
  }

  Future<void> _start(Map<String, dynamic> link) async {
    if (_busy) return;
    setState(() => _busy = true);
    try {
      final gps = await readDeviceCoordinates();
      final res = await http.post(
        Uri.parse(
          '${ApiConfig.defaults.restUrl}/cup-campaigns/${widget.entityKind}/${widget.entityId}/social/start',
        ),
        headers: {
          'Authorization': 'Bearer ${widget.accessToken}',
          'Content-Type': 'application/json',
        },
        body: jsonEncode({
          'platform_key': link['platform_key'],
          'fingerprint': widget.fingerprint,
          'visitor_id': await cupMobileVisitorId(),
          'user_agent': 'dama_mobile',
          if (gps.$1 != null) 'latitude': gps.$1,
          if (gps.$2 != null) 'longitude': gps.$2,
        }),
      );
      if (res.statusCode >= 300) return;
      final map = jsonDecode(res.body) as Map<String, dynamic>;
      final session = map['session'] as Map<String, dynamic>?;
      final id = (session?['id'] ?? '').toString();
      setState(() {
        _sessionId = id;
        _activeKey = (link['platform_key'] ?? '').toString();
        _state = (session?['state'] ?? '').toString();
      });
      final url = Uri.tryParse((link['url'] ?? '').toString());
      if (url != null) {
        await launchUrl(url, mode: LaunchMode.externalApplication);
      }
      _poll?.cancel();
      _poll = Timer.periodic(const Duration(seconds: 2), (_) => _refresh());
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _refresh() async {
    if (_sessionId.isEmpty) return;
    final res = await http.get(
      Uri.parse(
        '${ApiConfig.defaults.restUrl}/cup-campaigns/social/sessions/${Uri.encodeComponent(_sessionId)}',
      ),
      headers: {'Authorization': 'Bearer ${widget.accessToken}'},
    );
    if (!mounted || res.statusCode >= 300) return;
    final map = jsonDecode(res.body) as Map<String, dynamic>;
    final session = map['session'] as Map<String, dynamic>?;
    setState(() => _state = (session?['state'] ?? '').toString());
  }

  Future<void> _claim() async {
    if (_busy) return;
    setState(() => _busy = true);
    try {
      final gps = await readDeviceCoordinates();
      final res = await http.post(
        Uri.parse(
          '${ApiConfig.defaults.restUrl}/cup-campaigns/${widget.entityKind}/${widget.entityId}/social/claim',
        ),
        headers: {
          'Authorization': 'Bearer ${widget.accessToken}',
          'Content-Type': 'application/json',
        },
        body: jsonEncode({
          'session_id': _sessionId,
          'fingerprint': widget.fingerprint,
          'visitor_id': await cupMobileVisitorId(),
          'user_agent': 'dama_mobile',
          if (gps.$1 != null) 'latitude': gps.$1,
          if (gps.$2 != null) 'longitude': gps.$2,
        }),
      );
      if (!mounted) return;
      if (res.statusCode >= 300) {
        final map = jsonDecode(res.body) as Map<String, dynamic>;
        final key = (map['error_key'] ?? '').toString();
        final msg = _t(key).isNotEmpty ? _t(key) : _t('err_social_claimed');
        if (msg.isNotEmpty) {
          ScaffoldMessenger.of(context)
              .showSnackBar(SnackBar(content: Text(msg)));
        }
        return;
      }
      _poll?.cancel();
      QueryCache.invalidatePrefix(CacheKeys.cupCampaigns);
      setState(() {
        _sessionId = '';
        _activeKey = '';
        _state = '';
      });
      widget.onChanged();
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_t('social_player_title').isEmpty || widget.links.isEmpty) {
      return const SizedBox.shrink();
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(_t('social_player_title'),
            style: const TextStyle(fontWeight: FontWeight.w600)),
        if (_t('social_player_blurb').isNotEmpty)
          Text(_t('social_player_blurb')),
        ...widget.links.whereType<Map>().map((raw) {
          final link = Map<String, dynamic>.from(raw);
          final claimed = link['claimed'] == true;
          final key = (link['platform_key'] ?? '').toString();
          final waiting = _activeKey == key && _sessionId.isNotEmpty;
          return ListTile(
            contentPadding: EdgeInsets.zero,
            leading: Icon(_socialGlyph((link['icon'] ?? '').toString())),
            title: Text('${link['name'] ?? ''} · ${link['points'] ?? 0}'),
            subtitle: Text(
              [
                (link['platform_key'] ?? '').toString(),
                (link['url'] ?? '').toString(),
              ].where((part) => part.trim().isNotEmpty).join(' · '),
            ),
            trailing: claimed && _t('social_claimed').isNotEmpty
                ? Text(_t('social_claimed'))
                : waiting && _state == 'ready' && _t('social_claim').isNotEmpty
                    ? TextButton(
                        onPressed: _busy ? null : _claim,
                        child: Text(
                            _busy && _t('social_claim_pending').isNotEmpty
                                ? _t('social_claim_pending')
                                : _t('social_claim')))
                    : waiting && _t('social_wait').isNotEmpty
                        ? Text(_t('social_wait'))
                        : _t('social_open').isEmpty
                            ? null
                            : TextButton.icon(
                                onPressed: _busy ? null : () => _start(link),
                                icon: const Icon(Icons.open_in_new, size: 16),
                                label: Text(
                                  _busy &&
                                          _activeKey ==
                                              (link['platform_key'] ?? '')
                                                  .toString() &&
                                          _t('social_open_pending').isNotEmpty
                                      ? _t('social_open_pending')
                                      : _t('social_open'),
                                ),
                              ),
          );
        }),
      ],
    );
  }
}
