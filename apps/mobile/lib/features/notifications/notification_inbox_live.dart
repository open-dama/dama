import 'dart:async';

/// Lets the seated game / matchmaking sockets refresh the inbox immediately.
class NotificationInboxLive {
  NotificationInboxLive._();

  static final StreamController<void> _bus = StreamController<void>.broadcast();

  static Stream<void> get changes => _bus.stream;

  static void notify() {
    if (!_bus.isClosed) _bus.add(null);
  }
}
