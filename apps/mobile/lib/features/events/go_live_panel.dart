import 'dart:async';
import 'dart:convert';

import 'package:dama_mobile/core/network/api_config.dart';
import 'package:dama_mobile/core/types/events_organizer_chrome.dart';
import 'package:dama_mobile/core/theme/dama_theme.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:http/http.dart' as http;

/// Hosting Manage → Go Live: OBS Browser Source links (no stream key storage).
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
  String? _chatUrl;
  String? _voteUrl;
  String? _tickerUrl;
  String? _intermissionUrl;
  String? _directorUrl;
  String? _expiresAt;
  bool _active = false;
  String? _copiedUrl;
  Timer? _copiedTimer;

  String _soft(String raw, String fallback) {
    final t = raw.trim();
    return t.isEmpty ? fallback : t;
  }

  @override
  void initState() {
    super.initState();
    unawaited(_load());
  }

  @override
  void dispose() {
    _copiedTimer?.cancel();
    super.dispose();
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
          _error = _soft(
            widget.chrome.goLiveDisabledBlurb,
            'Go Live unavailable',
          );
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
      String? chat;
      String? vote;
      String? ticker;
      String? intermission;
      String? director;
      String? expires;
      var active = false;
      if (session is Map<String, dynamic>) {
        board = (session['board_url'] as String?)?.trim();
        overlay = (session['overlay_url'] as String?)?.trim();
        chat = (session['chat_url'] as String?)?.trim();
        vote = (session['vote_url'] as String?)?.trim();
        ticker = (session['ticker_url'] as String?)?.trim();
        intermission = (session['intermission_url'] as String?)?.trim();
        director = (session['director_url'] as String?)?.trim();
        expires = (session['expires_at'] as String?)?.trim();
        active = session['active'] == true;
      }
      setState(() {
        _loading = false;
        _enabled = map['enabled'] == true;
        _hostVerified = map['host_verified'] == true;
        _boardUrl = board;
        _overlayUrl = overlay;
        _chatUrl = chat;
        _voteUrl = vote;
        _tickerUrl = ticker;
        _intermissionUrl = intermission;
        _directorUrl = director;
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
        final msg =
            map is Map && map['error'] is String
                ? (map['error'] as String).trim()
                : _soft(
                  widget.chrome.goLiveToastGenerateFailed,
                  'Could not generate',
                );
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text(msg)));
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
              widget.chrome.goLiveToastGenerateFailed,
              'Could not generate',
            ),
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
    try {
      await Clipboard.setData(ClipboardData(text: next));
      if (!mounted) return;
      _copiedTimer?.cancel();
      setState(() => _copiedUrl = next);
      _copiedTimer = Timer(const Duration(milliseconds: 1800), () {
        if (mounted) setState(() => _copiedUrl = null);
      });
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(_soft(widget.chrome.toastCopyFailed, 'Could not copy')),
        ),
      );
    }
  }

  Widget _linkBlock({
    required String label,
    required String url,
    required String copyLabel,
  }) {
    final tokens = damaColorsOf(context);
    final copied = _copiedUrl == url;
    final tip = copied ? _soft(widget.chrome.copiedBlurb, 'Copied') : copyLabel;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(label, style: const TextStyle(fontWeight: FontWeight.w600)),
        const SizedBox(height: 4),
        DecoratedBox(
          decoration: BoxDecoration(
            border: Border.all(color: tokens.borderSubtle),
            borderRadius: BorderRadius.circular(8),
            color: tokens.surface,
          ),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Expanded(
                  child: SelectableText(
                    url,
                    style: const TextStyle(fontSize: 12, height: 1.4),
                  ),
                ),
                IconButton(
                  visualDensity: VisualDensity.compact,
                  tooltip: tip,
                  onPressed: () => _copy(url),
                  icon: Icon(
                    copied ? Icons.check : Icons.copy_outlined,
                    size: 18,
                    color: copied ? tokens.online : tokens.onSurfaceMuted,
                  ),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 12),
      ],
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
          _soft(
            chrome.goLiveDisabledBlurb,
            'Go Live tools are turned off by admin.',
          ),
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
    final hasCore =
        _active &&
        (_boardUrl ?? '').isNotEmpty &&
        (_overlayUrl ?? '').isNotEmpty;
    final hasPacks =
        _active &&
        ((_chatUrl ?? '').isNotEmpty ||
            (_voteUrl ?? '').isNotEmpty ||
            (_tickerUrl ?? '').isNotEmpty ||
            (_intermissionUrl ?? '').isNotEmpty ||
            (_directorUrl ?? '').isNotEmpty);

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
            'Generate secure OBS Browser Source links for this cup. Use Board and Overlay for the on-air picture; add Chat, Vote, Ticker, or Intermission only if you need them. Director is one combined 1920x1080 layout. Digital Dama never stores your platform stream key.',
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
          '2. ${_soft(chrome.goLiveYoutubeStep2, 'Add Browser Source for the overlay link (names + clocks over camera). Keep default transparent CSS. Optionally add Chat, Vote, Ticker, or Intermission as separate sources.')}',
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
        if (hasCore) ...[
          const SizedBox(height: 16),
          if ((_expiresAt ?? '').isNotEmpty)
            Text(
              '${_soft(chrome.goLiveExpiresLabel, 'Expires')}: $_expiresAt',
              style: TextStyle(color: tokens.onSurfaceMuted, fontSize: 12),
            ),
          const SizedBox(height: 8),
          _linkBlock(
            label: _soft(chrome.goLiveBoardLinkLabel, 'Board link'),
            url: _boardUrl!,
            copyLabel: _soft(chrome.goLiveCopyBoardAction, 'Copy board link'),
          ),
          _linkBlock(
            label: _soft(chrome.goLiveOverlayLinkLabel, 'Overlay link'),
            url: _overlayUrl!,
            copyLabel: _soft(
              chrome.goLiveCopyOverlayAction,
              'Copy overlay link',
            ),
          ),
          if (hasPacks) ...[
            Text(
              _soft(
                chrome.goLivePacksSectionTitle,
                'Producer packs (optional)',
              ),
              style: const TextStyle(fontWeight: FontWeight.w600),
            ),
            const SizedBox(height: 4),
            Text(
              _soft(
                chrome.goLivePacksSectionBlurb,
                'Each link is one OBS Browser Source job. Stack only what you need. Revoke expires every link for this cup.',
              ),
              style: TextStyle(color: tokens.onSurfaceMuted, fontSize: 12),
            ),
            const SizedBox(height: 8),
            if ((_chatUrl ?? '').isNotEmpty)
              _linkBlock(
                label: _soft(chrome.goLiveChatLinkLabel, 'Chat strip'),
                url: _chatUrl!,
                copyLabel: _soft(chrome.goLiveCopyChatAction, 'Copy chat link'),
              ),
            if ((_voteUrl ?? '').isNotEmpty)
              _linkBlock(
                label: _soft(chrome.goLiveVoteLinkLabel, 'Vote graphic'),
                url: _voteUrl!,
                copyLabel: _soft(chrome.goLiveCopyVoteAction, 'Copy vote link'),
              ),
            if ((_tickerUrl ?? '').isNotEmpty)
              _linkBlock(
                label: _soft(
                  chrome.goLiveTickerLinkLabel,
                  'Lower rail / ticker',
                ),
                url: _tickerUrl!,
                copyLabel: _soft(
                  chrome.goLiveCopyTickerAction,
                  'Copy ticker link',
                ),
              ),
            if ((_intermissionUrl ?? '').isNotEmpty)
              _linkBlock(
                label: _soft(
                  chrome.goLiveIntermissionLinkLabel,
                  'Intermission card',
                ),
                url: _intermissionUrl!,
                copyLabel: _soft(
                  chrome.goLiveCopyIntermissionAction,
                  'Copy intermission link',
                ),
              ),
            if ((_directorUrl ?? '').isNotEmpty)
              _linkBlock(
                label: _soft(
                  chrome.goLiveDirectorLinkLabel,
                  'Director (combined)',
                ),
                url: _directorUrl!,
                copyLabel: _soft(
                  chrome.goLiveCopyDirectorAction,
                  'Copy director link',
                ),
              ),
          ] else ...[
            Text(
              _soft(
                chrome.goLivePacksRegenerateBlurb,
                'Regenerate links to unlock optional producer packs (chat, vote, ticker, intermission, director).',
              ),
              style: TextStyle(color: tokens.onSurfaceMuted, fontSize: 12),
            ),
          ],
        ] else ...[
          const SizedBox(height: 16),
          Text(
            _soft(
              chrome.goLiveInactiveBlurb,
              'No active links yet. Generate board, overlay, and optional producer pack URLs for OBS.',
            ),
            style: TextStyle(color: tokens.onSurfaceMuted),
          ),
        ],
      ],
    );
  }
}
