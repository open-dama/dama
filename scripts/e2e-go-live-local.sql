-- Local-only Go Live E2E checks (dama_postgres). Additive test rows cleaned at end.
-- Does not touch live. Does not drop schema.

\set ON_ERROR_STOP on

DO $$
DECLARE
  v_verified uuid;
  v_unverified uuid;
  v_event uuid;
  v_sess uuid;
  v_board text;
  v_overlay text;
  v_board_hash text;
  v_overlay_hash text;
  v_kind_board int;
  v_kind_overlay int;
  v_revoked timestamptz;
  v_active_count int;
  v_yt_cols int;
  v_flag boolean;
  v_expiry int;
  v_chrome text;
  v_catalog boolean;
BEGIN
  -- 1) Migration artifacts
  SELECT enabled INTO v_flag FROM feature_flags WHERE key = 'go_live_enabled';
  IF v_flag IS DISTINCT FROM TRUE THEN
    RAISE EXCEPTION 'FAIL flag should default true, got %', v_flag;
  END IF;
  RAISE NOTICE 'PASS flag default ON';

  SELECT (value->>'default_expiry_hours')::int INTO v_expiry
  FROM platform_settings WHERE key = 'go_live_settings';
  IF v_expiry IS NULL OR v_expiry < 1 THEN
    RAISE EXCEPTION 'FAIL go_live_settings incomplete';
  END IF;
  RAISE NOTICE 'PASS settings default_expiry_hours=%', v_expiry;

  SELECT value->>'go_live_youtube_step_1' INTO v_chrome
  FROM platform_settings WHERE key = 'events_organizer_chrome';
  IF COALESCE(trim(v_chrome), '') = '' THEN
    RAISE EXCEPTION 'FAIL youtube checklist chrome missing';
  END IF;
  IF position(E'\u2014' in v_chrome) > 0 OR position(E'\u2013' in v_chrome) > 0 THEN
    RAISE EXCEPTION 'FAIL em dash in chrome';
  END IF;
  RAISE NOTICE 'PASS stream checklist chrome';

  SELECT EXISTS (
    SELECT 1 FROM jsonb_array_elements(
      (SELECT value->'toggles' FROM platform_settings WHERE key = 'feature_flag_catalog')
    ) t WHERE t->>'key' = 'go_live_enabled' AND t->>'state_field' = 'goLiveEnabled'
  ) INTO v_catalog;
  IF NOT v_catalog THEN
    RAISE EXCEPTION 'FAIL feature_flag_catalog missing go_live_enabled';
  END IF;
  RAISE NOTICE 'PASS admin catalog toggle';

  SELECT count(*) INTO v_yt_cols
  FROM information_schema.columns
  WHERE table_schema = 'public' AND table_name = 'go_live_sessions'
    AND (column_name ILIKE '%youtube%' OR column_name ILIKE '%stream_key%');
  IF v_yt_cols <> 0 THEN
    RAISE EXCEPTION 'FAIL unexpected youtube/stream_key columns';
  END IF;
  RAISE NOTICE 'PASS no YouTube stream key columns';

  -- 2) Users for verified gate simulation
  SELECT id INTO v_verified FROM users
  WHERE phone_kyc_verified_at IS NOT NULL OR document_kyc_verified_at IS NOT NULL
  ORDER BY created_at LIMIT 1;
  IF v_verified IS NULL THEN
    RAISE EXCEPTION 'FAIL need verified user in local db';
  END IF;

  SELECT id INTO v_unverified FROM users
  WHERE phone_kyc_verified_at IS NULL AND document_kyc_verified_at IS NULL
  ORDER BY created_at LIMIT 1;
  IF v_unverified IS NULL THEN
    RAISE EXCEPTION 'FAIL need unverified user in local db';
  END IF;
  RAISE NOTICE 'PASS verified and unverified users present';

  -- 3) Temp event + session (token create path mirrors store hashing)
  INSERT INTO hosted_events (
    organizer_id, title, format_id, size_id, max_players,
    host_fee_amount, host_fee_currency, entry_fee_amount, entry_fee_currency,
    is_free_entry, join_code, status, meta, board_size
  ) VALUES (
    v_verified, 'E2E_GO_LIVE_TEMP_DELETE_ME', 'knockout', '8', 8,
    1.00, 'ETB', 0, 'ETB', TRUE, 'E2EGLV99', 'open', '{"e2e_go_live": true}'::jsonb,
    COALESCE((SELECT (value->>'size')::int FROM platform_settings WHERE key = 'board_rules'), 10)
  ) RETURNING id INTO v_event;

  v_board := 'glb_e2e_board_token_local_only_001';
  v_overlay := 'glo_e2e_overlay_token_local_only_001';
  v_board_hash := encode(digest(v_board, 'sha256'), 'hex');
  v_overlay_hash := encode(digest(v_overlay, 'sha256'), 'hex');

  INSERT INTO go_live_sessions (
    event_id, created_by, board_token, overlay_token,
    board_token_hash, overlay_token_hash, expires_at
  ) VALUES (
    v_event, v_verified, v_board, v_overlay,
    v_board_hash, v_overlay_hash, NOW() + interval '72 hours'
  ) RETURNING id INTO v_sess;

  SELECT count(*) INTO v_kind_board FROM go_live_sessions
  WHERE board_token_hash = v_board_hash AND revoked_at IS NULL AND expires_at > NOW();
  SELECT count(*) INTO v_kind_overlay FROM go_live_sessions
  WHERE overlay_token_hash = v_overlay_hash AND revoked_at IS NULL AND expires_at > NOW();
  IF v_kind_board <> 1 OR v_kind_overlay <> 1 THEN
    RAISE EXCEPTION 'FAIL token resolve counts board=% overlay=%', v_kind_board, v_kind_overlay;
  END IF;
  RAISE NOTICE 'PASS tokenized board+overlay resolve';

  -- Pin match
  UPDATE go_live_sessions SET game_id = 'e2e-game', updated_at = NOW() WHERE id = v_sess;
  IF NOT EXISTS (SELECT 1 FROM go_live_sessions WHERE id = v_sess AND game_id = 'e2e-game') THEN
    RAISE EXCEPTION 'FAIL pin game';
  END IF;
  UPDATE go_live_sessions SET game_id = NULL, updated_at = NOW() WHERE id = v_sess;
  RAISE NOTICE 'PASS pin/unpin';

  -- Revoke
  UPDATE go_live_sessions SET revoked_at = NOW(), updated_at = NOW()
  WHERE event_id = v_event AND revoked_at IS NULL;
  SELECT revoked_at INTO v_revoked FROM go_live_sessions WHERE id = v_sess;
  IF v_revoked IS NULL THEN
    RAISE EXCEPTION 'FAIL revoke';
  END IF;
  SELECT count(*) INTO v_active_count FROM go_live_sessions
  WHERE event_id = v_event AND revoked_at IS NULL;
  IF v_active_count <> 0 THEN
    RAISE EXCEPTION 'FAIL active after revoke';
  END IF;
  RAISE NOTICE 'PASS revoke';

  -- Expiry semantics: insert expired session, confirm not active
  INSERT INTO go_live_sessions (
    event_id, created_by, board_token, overlay_token,
    board_token_hash, overlay_token_hash, expires_at
  ) VALUES (
    v_event, v_verified, 'glb_e2e_expired_token_local_002', 'glo_e2e_expired_token_local_002',
    encode(digest('glb_e2e_expired_token_local_002', 'sha256'), 'hex'),
    encode(digest('glo_e2e_expired_token_local_002', 'sha256'), 'hex'),
    NOW() - interval '1 hour'
  );
  SELECT count(*) INTO v_active_count FROM go_live_sessions
  WHERE event_id = v_event AND revoked_at IS NULL AND expires_at > NOW();
  IF v_active_count <> 0 THEN
    RAISE EXCEPTION 'FAIL expired session counted active';
  END IF;
  RAISE NOTICE 'PASS expiry gate';

  -- Cleanup ONLY our temp rows
  DELETE FROM go_live_sessions WHERE event_id = v_event;
  DELETE FROM hosted_events WHERE id = v_event AND title = 'E2E_GO_LIVE_TEMP_DELETE_ME';
  RAISE NOTICE 'PASS cleanup temp rows';
  RAISE NOTICE 'PASS go live local e2e complete';
END $$;
