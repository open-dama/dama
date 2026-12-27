-- Stop after play is a resign. Result screens and notifications must say that clearly.
-- Soft-fill chrome only. Existing board-win copy stays unchanged.
-- No em dashes.

UPDATE platform_settings
SET value = value || jsonb_build_object(
  'match_resigned_message',
    COALESCE(
      NULLIF(trim(value->>'match_resigned_message'), ''),
      'You resigned. This is not a played win.'
    ),
  'match_opponent_resigned_message',
    COALESCE(
      NULLIF(trim(value->>'match_opponent_resigned_message'), ''),
      'Your opponent resigned. This is not a played win.'
    ),
  'match_resign_status_message',
    COALESCE(
      NULLIF(trim(value->>'match_resign_status_message'), ''),
      'This match ended by resignation.'
    ),
  'notif_result_resigned',
    COALESCE(
      NULLIF(trim(value->>'notif_result_resigned'), ''),
      'resigned'
    ),
  'notif_result_opponent_resigned',
    COALESCE(
      NULLIF(trim(value->>'notif_result_opponent_resigned'), ''),
      'opponent resigned'
    )
),
    updated_at = NOW()
WHERE key = 'play_chrome';
