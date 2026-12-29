import 'package:dama_mobile/features/campaign/parse_cup_campaign_pass_code.dart';
import 'package:flutter/material.dart';
import 'package:mobile_scanner/mobile_scanner.dart';

class CupCampaignPassScanPage extends StatefulWidget {
  const CupCampaignPassScanPage({
    super.key,
    required this.chrome,
  });

  final Map<String, dynamic> chrome;

  @override
  State<CupCampaignPassScanPage> createState() =>
      _CupCampaignPassScanPageState();
}

class _CupCampaignPassScanPageState extends State<CupCampaignPassScanPage> {
  final MobileScannerController _controller = MobileScannerController(
    detectionSpeed: DetectionSpeed.normal,
    facing: CameraFacing.back,
  );
  bool _handled = false;
  bool _switching = false;

  String _t(String key) => ((widget.chrome[key] ?? '') as String).trim();

  bool get _ready =>
      _t('redeem_scan_title').isNotEmpty &&
      _t('redeem_scan_blurb').isNotEmpty &&
      _t('redeem_scan_start').isNotEmpty &&
      _t('redeem_scan_cancel').isNotEmpty &&
      _t('redeem_scan_switch').isNotEmpty &&
      _t('redeem_scan_starting').isNotEmpty &&
      _t('redeem_scan_invalid').isNotEmpty &&
      _t('redeem_scan_camera').isNotEmpty;

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  void _onDetect(BarcodeCapture capture) {
    if (_handled) return;
    String raw = '';
    for (final barcode in capture.barcodes) {
      final value = (barcode.rawValue ?? '').trim();
      if (value.isNotEmpty) {
        raw = value;
        break;
      }
    }
    if (raw.isEmpty) return;
    final code = parseCupCampaignPassCode(raw);
    if (code == null) {
      final msg = _t('redeem_scan_invalid');
      if (msg.isNotEmpty && mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(msg)));
      }
      return;
    }
    _handled = true;
    Navigator.of(context).pop(code);
  }

  Future<void> _switchCamera() async {
    if (_switching) return;
    setState(() => _switching = true);
    try {
      await _controller.switchCamera();
    } finally {
      if (mounted) setState(() => _switching = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (!_ready) {
      return const Scaffold(body: SizedBox.shrink());
    }
    final title = _t('redeem_scan_title');
    final blurb = _t('redeem_scan_blurb');
    final cameraError = _t('redeem_scan_camera');
    final starting = _t('redeem_scan_starting');
    final switchLabel = _t('redeem_scan_switch');
    final cancelLabel = _t('redeem_scan_cancel');
    return Scaffold(
      appBar: AppBar(title: Text(title)),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.all(16),
            child: Text(blurb),
          ),
          Expanded(
            child: MobileScanner(
              controller: _controller,
              onDetect: _onDetect,
              placeholderBuilder: (context, child) {
                return Center(
                    child: Text(starting, textAlign: TextAlign.center));
              },
              errorBuilder: (context, error, child) {
                return Center(
                  child: Padding(
                    padding: const EdgeInsets.all(16),
                    child: Text(cameraError, textAlign: TextAlign.center),
                  ),
                );
              },
            ),
          ),
          SafeArea(
            child: Padding(
              padding: const EdgeInsets.fromLTRB(16, 8, 16, 16),
              child: ValueListenableBuilder<MobileScannerState>(
                valueListenable: _controller,
                builder: (context, state, _) {
                  final cameras = state.availableCameras;
                  final canSwitch = cameras == null || cameras > 1;
                  return Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    alignment: WrapAlignment.end,
                    children: [
                      if (canSwitch)
                        OutlinedButton.icon(
                          onPressed: _switching ? null : _switchCamera,
                          icon: const Icon(Icons.cameraswitch),
                          label: Text(switchLabel),
                        ),
                      OutlinedButton(
                        onPressed: () => Navigator.of(context).pop(),
                        child: Text(cancelLabel),
                      ),
                    ],
                  );
                },
              ),
            ),
          ),
        ],
      ),
    );
  }
}
