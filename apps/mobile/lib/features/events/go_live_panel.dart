import 'dart:async';
import 'dart:convert';

import 'package:dama_mobile/core/network/api_config.dart';
import 'package:dama_mobile/core/types/events_organizer_chrome.dart';
import 'package:dama_mobile/core/theme/dama_theme.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:http/http.dart' as http;

/// Hosting Manage → Go Live: OBS Browser Source links (no YouTube stream key storage).
class GoLivePanel extends StatefulWidget {
  const GoLivePanel({
    super.key,
    required this.eventId,
    required this.accessToken,
    required this.chrome,
    required this.goLiveFlagOn,
  });

  final String eventId;
  final String accessToken;
  final EventsOrganizerChrome chrome;
  final bool goLiveFlagOn;

  @override
  State<GoLivePanel> createState() => _GoLivePanelState();
}

class _GoLivePanelState extends State<GoLivePanel> {
  bool _loading = true;
  bool _busy = false;
  String _error = '';
  bool _enabled = false;
  bool _hostVerified = false;
  String? _boardUrl;
  String? _overlayUrl;
  String? _expiresAt;
  bool _active = false;

  String _soft(String raw, String fallback) {
    final t = raw.trim();
    return t.isEmpty ? fallback : t;
  }

  @override
  void initState() {
    super.initState();
    unawaited(_load());
  }

  Future<void> _load() async {
    if (!widget.goLiveFlagOn) {
      setState(() {
        _loading = false;
        _enabled = false;
      });
      return;
    }
    setState(() {
      _loading = true;
      _error = '';
    });
    try {
      final res = await http.get(
        Uri.parse(
          '${ApiConfig.baseUrl}/api/v1/events/${widget.eventId}/go-live',
        ),
        headers: {
          'Authorization': 'Bearer ${widget.accessToken}',
          'Accept': 'application/json',
        },
      );
      if (!mounted) return;
      if (res.statusCode != 200) {
        setState(() {
          _loading = false;
          _error =
              _soft(widget.chrome.goLiveDisabledBlurb, 'Go Live unavailable');
        });
        return;
      }
      final map = jsonDecode(res.body);
      if (map is! Map<String, dynamic>) {
        setState(() {
          _loading = false;
          _error = 'unavailable';
        });
        return;
      }
      final session = map['session'];
      String? board;
      String? overlay;
      String? expires;
      var active = false;
      if (session is Map<String, dynamic>) {
        board = (session['board_url'] as String?)?.trim();
        overlay = (session['overlay_url'] as String?)?.trim();
        expires = (session['expires_at'] as String?)?.trim();
        active = session['active'] == true;
      }
      setState(() {
        _loading = false;
        _enabled = map['enabled'] == true;
        _hostVerified = map['host_verified'] == true;
        _boardUrl = board;
        _overlayUrl = overlay;
        _expiresAt = expires;
        _active = active;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = 'unavailable';
      });
    }
  }

  Future<void> _generate() async {
    setState(() => _busy = true);
    try {
      final res = await http.post(
        Uri.parse(
          '${ApiConfig.baseUrl}/api/v1/events/${widget.eventId}/go-live',
        ),
        headers: {
          'Authorization': 'Bearer ${widget.accessToken}',
          'Accept': 'application/json',
          'Content-Type': 'application/json',
        },
        body: jsonEncode({'game_id': null}),
      );
      if (!mounted) return;
      if (res.statusCode != 200 && res.statusCode != 201) {
        final map = jsonDecode(res.body);
        final msg = map is Map && map['error'] is String
            ? (map['error'] as String).trim()
            : _soft(
                widget.chrome.goLiveToastGenerateFailed, 'Could not generate');
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(msg)));
        setState(() => _busy = false);
        return;
      }
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            _soft(widget.chrome.goLiveToastGenerated, 'Go Live links ready'),
          ),
        ),
      );
      await _load();
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            _soft(
                widget.chrome.goLiveToastGenerateFailed, 'Could not generate'),
          ),
        ),
      );
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _revoke() async {
    setState(() => _busy = true);
    try {
      final res = await http.post(
        Uri.parse(
          '${ApiConfig.baseUrl}/api/v1/events/${widget.eventId}/go-live/revoke',
        ),
        headers: {
          'Authorization': 'Bearer ${widget.accessToken}',
          'Accept': 'application/json',
          'Content-Type': 'application/json',
        },
        body: '{}',
      );
      if (!mounted) return;
      if (res.statusCode != 200) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              _soft(widget.chrome.goLiveToastRevokeFailed, 'Could not revoke'),
            ),
          ),
        );
        setState(() => _busy = false);
        return;
      }
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            _soft(widget.chrome.goLiveToastRevoked, 'Go Live links revoked'),
          ),
        ),
      );
      await _load();
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            _soft(widget.chrome.goLiveToastRevokeFailed, 'Could not revoke'),
          ),
        ),
      );
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _copy(String text) async {
    final next = text.trim();
    if (next.isEmpty) return;
    await Clipboard.setData(ClipboardData(text: next));
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text(widget.chrome.copiedBlurb)),
    );
  }

  @override
  Widget build(BuildContext context) {
    final chrome = widget.chrome;
    final tokens = damaColorsOf(context);
    if (!widget.goLiveFlagOn || !_enabled) {
      return Padding(
        padding: const EdgeInsets.all(16),
        child: Text(
          _soft(chrome.goLiveDisabledBlurb,
              'Go Live tools are turned off by admin.'),
          style: TextStyle(color: tokens.onSurfaceMuted),
        ),
      );
    }
    if (_loading) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_error.isNotEmpty) {
      return Padding(
        padding: const EdgeInsets.all(16),
        child: Text(_error, style: TextStyle(color: tokens.danger)),
      );
    }
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Text(
          _soft(chrome.goLiveTitle, 'Go Live'),
          style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w600),
        ),
        const SizedBox(height: 8),
        Text(
          _soft(
            chrome.goLiveBlurb,
            'Generate secure board and overlay links for OBS Browser Source (or similar). Use them for any stream destination or TV workflow. Digital Dama never stores your platform stream key.',
          ),
          style: TextStyle(color: tokens.onSurfaceMuted, fontSize: 13),
        ),
        if (!_hostVerified) ...[
          const SizedBox(height: 12),
          Text(
            _soft(
              chrome.goLiveVerifyRequiredBlurb,
              'Verify your phone (or complete document verification) before generating Go Live links.',
            ),
            style: TextStyle(color: tokens.onSurfaceMuted, fontSize: 13),
          ),
        ],
        const SizedBox(height: 16),
        Text(
          _soft(
            chrome.goLiveYoutubeChecklistTitle,
            'Stream destination (OBS or encoder)',
          ),
          style: const TextStyle(fontWeight: FontWeight.w600),
        ),
        const SizedBox(height: 8),
        Text(
          '1. ${_soft(chrome.goLiveYoutubeStep1, 'In OBS (or your encoder): Settings, Stream, pick your service (YouTube, Twitch, Facebook, custom RTMP, and so on) and paste that platform stream key there only.')}',
        ),
        Text(
          '2. ${_soft(chrome.goLiveYoutubeStep2, 'Add Browser Source, paste the overlay link (names + clocks over camera). Keep default transparent CSS.')}',
        ),
        Text(
          '3. ${_soft(chrome.goLiveYoutubeStep3, 'Add Browser Source or Window Capture for the board link to show the match.')}',
        ),
        Text(
          '4. ${_soft(chrome.goLiveYoutubeStep4, 'Start streaming (or send the program feed to your TV / production switcher).')}',
        ),
        const SizedBox(height: 16),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            FilledButton(
              onPressed: (!_hostVerified || _busy) ? null : _generate,
              child: Text(
                _busy
                    ? _soft(chrome.goLiveGeneratePending, 'Generating...')
                    : _soft(chrome.goLiveGenerateAction, 'Generate links'),
              ),
            ),
            if (_active)
              OutlinedButton(
                onPressed: _busy ? null : _revoke,
                child: Text(_soft(chrome.goLiveRevokeAction, 'Revoke links')),
              ),
          ],
        ),
        if (_active &&
            (_boardUrl ?? '').isNotEmpty &&
            (_overlayUrl ?? '').isNotEmpty) ...[
          const SizedBox(height: 16),
          if ((_expiresAt ?? '').isNotEmpty)
            Text(
              '${_soft(chrome.goLiveExpiresLabel, 'Expires')}: $_expiresAt',
              style: TextStyle(color: tokens.onSurfaceMuted, fontSize: 12),
            ),
          const SizedBox(height: 8),
          Text(_soft(chrome.goLiveBoardLinkLabel, 'Board link'),
              style: const TextStyle(fontWeight: FontWeight.w600)),
          SelectableText(_boardUrl!, style: const TextStyle(fontSize: 12)),
          TextButton(
            onPressed: () => _copy(_boardUrl!),
            child: Text(_soft(chrome.goLiveCopyBoardAction, 'Copy board link')),
          ),
          const SizedBox(height: 8),
          Text(_soft(chrome.goLiveOverlayLinkLabel, 'Overlay link'),
              style: const TextStyle(fontWeight: FontWeight.w600)),
          SelectableText(_overlayUrl!, style: const TextStyle(fontSize: 12)),
          TextButton(
            onPressed: () => _copy(_overlayUrl!),
            child: Text(
                _soft(chrome.goLiveCopyOverlayAction, 'Copy overlay link')),
          ),
        ] else ...[
          const SizedBox(height: 16),
          Text(
            _soft(
              chrome.goLiveInactiveBlurb,
              'No active links yet. Generate board and overlay URLs for OBS.',
            ),
            style: TextStyle(color: tokens.onSurfaceMuted),
          ),
        ],
      ],
    );
  }
}
