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
import 'package:url_launcher/url_launcher.dart';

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
  bool _copied = false;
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

  Future<void> _download(String format) async {
    final token = (_door?['token'] ?? '').toString().trim();
    if (token.isEmpty) return;
    final res = await http.get(
      Uri.parse(
        '${ApiConfig.defaults.restUrl}/host-doors/${Uri.encodeComponent(token)}/qr.$format',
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
      mimeType: format == 'svg' ? 'image/svg+xml' : 'image/png',
    );
  }

  @override
  Widget build(BuildContext context) {
    if (_t('door_title').isEmpty) return const SizedBox.shrink();
    if (_loading && _door == null) return const HostDoorCardSkeleton();
    final share = (_door?['share_url'] ?? '').toString().trim();
    final token = (_door?['token'] ?? '').toString().trim();
    final pngLabel = _t('door_download_png').isNotEmpty
        ? _t('door_download_png')
        : _t('door_download');
    final openLabel =
        _t('door_open').isNotEmpty ? _t('door_open') : _t('door_open_cup');
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Card(
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  const Icon(Icons.qr_code, size: 16),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      _t('door_title').toUpperCase(),
                      style: const TextStyle(
                        fontWeight: FontWeight.w700,
                        letterSpacing: 0.4,
                      ),
                    ),
                  ),
                ],
              ),
              if (_t('door_blurb').isNotEmpty)
                Text(
                  _t('door_blurb').toUpperCase(),
                  style: Theme.of(context).textTheme.labelSmall,
                ),
              const SizedBox(height: 12),
              Center(
                child: Container(
                  padding: const EdgeInsets.all(16),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(16),
                    border: Border.all(color: Theme.of(context).dividerColor),
                    boxShadow: const [
                      BoxShadow(
                        color: Color(0x1A000000),
                        blurRadius: 16,
                        offset: Offset(0, 8),
                      ),
                    ],
                  ),
                  child: token.isNotEmpty
                      ? Image.network(
                          '${ApiConfig.defaults.restUrl}/host-doors/${Uri.encodeComponent(token)}/qr.png?v=${Uri.encodeComponent(token)}',
                          height: 140,
                          width: 140,
                          fit: BoxFit.contain,
                          errorBuilder: (_, __, ___) => const SizedBox(
                            height: 140,
                            width: 140,
                            child: Icon(Icons.qr_code, size: 40),
                          ),
                        )
                      : const SizedBox(
                          height: 140,
                          width: 140,
                          child: Icon(Icons.qr_code, size: 40),
                        ),
                ),
              ),
              if (share.isNotEmpty) ...[
                const SizedBox(height: 8),
                Text(
                  share,
                  textAlign: TextAlign.center,
                  style: Theme.of(context).textTheme.bodySmall,
                ),
              ],
              const SizedBox(height: 12),
              if (pngLabel.isNotEmpty)
                SizedBox(
                  width: double.infinity,
                  child: OutlinedButton.icon(
                    onPressed: token.isEmpty
                        ? null
                        : () => unawaited(_download('png')),
                    icon: const Icon(Icons.download),
                    label: Text(pngLabel),
                  ),
                ),
              if (_t('door_download_svg').isNotEmpty) ...[
                const SizedBox(height: 8),
                SizedBox(
                  width: double.infinity,
                  child: OutlinedButton.icon(
                    onPressed: token.isEmpty
                        ? null
                        : () => unawaited(_download('svg')),
                    icon: const Icon(Icons.download),
                    label: Text(_t('door_download_svg')),
                  ),
                ),
              ],
              if (_t('door_copy').isNotEmpty) ...[
                const SizedBox(height: 8),
                SizedBox(
                  width: double.infinity,
                  child: TextButton.icon(
                    onPressed: share.isEmpty
                        ? null
                        : () async {
                            await Clipboard.setData(ClipboardData(text: share));
                            if (!mounted) return;
                            setState(() => _copied = true);
                            if (_t('door_copied').isNotEmpty) {
                              ScaffoldMessenger.of(context).showSnackBar(
                                  SnackBar(content: Text(_t('door_copied'))));
                            }
                            await Future<void>.delayed(
                                const Duration(seconds: 2));
                            if (mounted) setState(() => _copied = false);
                          },
                    icon: Icon(_copied ? Icons.check : Icons.copy),
                    label: Text(_t('door_copy')),
                  ),
                ),
              ],
              if (share.isNotEmpty) ...[
                const SizedBox(height: 12),
                if (_t('door_link_label').isNotEmpty)
                  Text(_t('door_link_label')),
                Container(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: Theme.of(context).dividerColor),
                  ),
                  child: Row(
                    children: [
                      Expanded(
                        child: Text(
                          share,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(fontFamily: 'monospace'),
                        ),
                      ),
                      if (_t('door_copy').isNotEmpty)
                        IconButton(
                          tooltip: _t('door_copy'),
                          onPressed: () async {
                            await Clipboard.setData(ClipboardData(text: share));
                            if (!mounted) return;
                            setState(() => _copied = true);
                            if (_t('door_copied').isNotEmpty) {
                              ScaffoldMessenger.of(context).showSnackBar(
                                  SnackBar(content: Text(_t('door_copied'))));
                            }
                            await Future<void>.delayed(
                                const Duration(seconds: 2));
                            if (mounted) setState(() => _copied = false);
                          },
                          icon: Icon(_copied ? Icons.check : Icons.copy),
                        ),
                      if (openLabel.isNotEmpty)
                        IconButton(
                          tooltip: openLabel,
                          onPressed: () async {
                            final uri = Uri.tryParse(share);
                            if (uri == null) return;
                            await launchUrl(uri,
                                mode: LaunchMode.externalApplication);
                          },
                          icon: const Icon(Icons.open_in_new),
                        ),
                    ],
                  ),
                ),
              ],
              if (_t('door_rotate').isNotEmpty)
                Padding(
                  padding: const EdgeInsets.only(top: 8),
                  child: OutlinedButton(
                    onPressed: _rotateBusy ? null : _rotate,
                    child: Text(
                        _rotateBusy && _t('door_rotate_pending').isNotEmpty
                            ? _t('door_rotate_pending')
                            : _t('door_rotate')),
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}
