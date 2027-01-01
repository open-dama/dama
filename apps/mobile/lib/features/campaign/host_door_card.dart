import 'dart:async';
import 'dart:convert';

import 'package:dama_mobile/core/cache/query_cache.dart';
import 'package:dama_mobile/core/io/share_bytes.dart';
import 'package:dama_mobile/core/network/api_config.dart';
import 'package:dama_mobile/core/ui/shimmer_skeletons.dart';
import 'package:dama_mobile/features/notifications/notification_inbox_live.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:http/http.dart' as http;

class HostDoorCard extends StatefulWidget {
  const HostDoorCard({
    super.key,
    required this.accessToken,
    required this.chrome,
  });

  final String accessToken;
  final Map<String, dynamic> chrome;

  @override
  State<HostDoorCard> createState() => _HostDoorCardState();
}

class _HostDoorCardState extends State<HostDoorCard> {
  Map<String, dynamic>? _door;
  bool _loading = true;
  bool _rotateBusy = false;
  bool _routeCovered = false;
  bool? _tabVisible;
  StreamSubscription<void>? _live;

  String _t(String key) => ((widget.chrome[key] ?? '') as String).trim();

  String get _cacheKey =>
      CacheKeys.cupCampaign(widget.accessToken, 'host-door-mine');

  @override
  void initState() {
    super.initState();
    final cached = QueryCache.read<Map<String, dynamic>>(
      _cacheKey,
      allowStale: true,
    );
    if (cached != null) {
      _door = cached;
      _loading = false;
    }
    unawaited(_load());
    _live = NotificationInboxLive.changes.listen((_) {
      if (mounted) unawaited(_load());
    });
  }

  @override
  void dispose() {
    unawaited(_live?.cancel());
    super.dispose();
  }

  @override
  void didUpdateWidget(covariant HostDoorCard oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.accessToken != widget.accessToken) {
      unawaited(_load());
    }
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final current = ModalRoute.of(context)?.isCurrent ?? true;
    if (!current) {
      _routeCovered = true;
      return;
    }
    if (_routeCovered) {
      _routeCovered = false;
      unawaited(_load());
    }
    final visible = TickerMode.of(context);
    if (_tabVisible == false && visible) {
      unawaited(_load());
    }
    _tabVisible = visible;
  }

  Future<void> _load() async {
    if (widget.accessToken.trim().isEmpty || _t('door_title').isEmpty) {
      if (mounted) setState(() => _loading = false);
      return;
    }
    try {
      final res = await http.get(
        Uri.parse('${ApiConfig.defaults.restUrl}/host-doors/mine'),
        headers: {'Authorization': 'Bearer ${widget.accessToken}'},
      );
      if (!mounted) return;
      if (res.statusCode >= 300) {
        setState(() => _loading = false);
        return;
      }
      final door = jsonDecode(res.body) as Map<String, dynamic>;
      setState(() {
        _door = door;
        _loading = false;
      });
      QueryCache.write(_cacheKey, door);
    } catch (_) {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _rotate() async {
    final confirm = _t('door_rotate_confirm');
    if (confirm.isEmpty) return;
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        content: Text(confirm),
        actions: [
          if (_t('cancel_action').isNotEmpty)
            TextButton(
              onPressed: () => Navigator.pop(ctx, false),
              child: Text(_t('cancel_action')),
            ),
          if (_t('door_rotate').isNotEmpty)
            TextButton(
              onPressed: () => Navigator.pop(ctx, true),
              child: Text(_t('door_rotate')),
            ),
        ],
      ),
    );
    if (ok != true || _rotateBusy) return;
    setState(() => _rotateBusy = true);
    try {
      final res = await http.post(
        Uri.parse('${ApiConfig.defaults.restUrl}/host-doors/mine/rotate'),
        headers: {'Authorization': 'Bearer ${widget.accessToken}'},
      );
      if (!mounted || res.statusCode >= 300) return;
      final door = jsonDecode(res.body) as Map<String, dynamic>;
      QueryCache.invalidatePrefix(CacheKeys.cupCampaigns);
      QueryCache.write(_cacheKey, door);
      setState(() => _door = door);
      if (_t('door_rotated').isNotEmpty) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(_t('door_rotated'))));
      }
    } finally {
      if (mounted) setState(() => _rotateBusy = false);
    }
  }

  Future<void> _download() async {
    final token = (_door?['token'] ?? '').toString().trim();
    if (token.isEmpty) return;
    final res = await http.get(
      Uri.parse(
        '${ApiConfig.defaults.restUrl}/host-doors/${Uri.encodeComponent(token)}/qr.png',
      ),
    );
    if (res.statusCode != 200) return;
    final cd = res.headers['content-disposition'] ?? '';
    final match =
        RegExp(r'filename="?([^";]+)"?', caseSensitive: false).firstMatch(cd);
    final filename = (match?.group(1) ?? '').trim();
    if (filename.isEmpty) return;
    await shareBytesAsFile(
      bytes: res.bodyBytes,
      filename: filename,
      mimeType: 'image/png',
    );
  }

  @override
  Widget build(BuildContext context) {
    if (_t('door_title').isEmpty) return const SizedBox.shrink();
    if (_loading && _door == null) return const HostDoorCardSkeleton();
    final share = (_door?['share_url'] ?? '').toString().trim();
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(_t('door_title'),
              style: const TextStyle(fontWeight: FontWeight.w600)),
          if (_t('door_blurb').isNotEmpty) Text(_t('door_blurb')),
          Wrap(
            spacing: 8,
            children: [
              if (share.isNotEmpty && _t('door_copy').isNotEmpty)
                OutlinedButton(
                  onPressed: () async {
                    await Clipboard.setData(ClipboardData(text: share));
                    if (!context.mounted || _t('door_copied').isEmpty) return;
                    ScaffoldMessenger.of(context).showSnackBar(
                        SnackBar(content: Text(_t('door_copied'))));
                  },
                  child: Text(_t('door_copy')),
                ),
              if (_t('door_download').isNotEmpty)
                OutlinedButton(
                  onPressed: _download,
                  child: Text(_t('door_download')),
                ),
              if (_t('door_rotate').isNotEmpty)
                OutlinedButton(
                  onPressed: _rotateBusy ? null : _rotate,
                  child: Text(
                      _rotateBusy && _t('door_rotate_pending').isNotEmpty
                          ? _t('door_rotate_pending')
                          : _t('door_rotate')),
                ),
            ],
          ),
        ],
      ),
    );
  }
}
