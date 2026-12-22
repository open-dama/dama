-- Refine prize pool flag copy for funded free cups.
-- Paid-cup meaning stays. Free cups can show and lock a cash prize only when
-- Free cup cash prizes is on. This file updates labels only. It does not change flag on/off.

UPDATE platform_settings
SET value = jsonb_set(
  value,
  '{toggles}',
  (
    SELECT COALESCE(jsonb_agg(
      CASE
        WHEN elem->>'key' = 'prize_pool_display_enabled'
          THEN elem || jsonb_build_object(
            'description',
            'Allow paid cups, and free cups with a cash prize, to show the current pot and if-full prize pool on cards. Free cash prizes also need Free cup cash prizes on.'
          )
        WHEN elem->>'key' = 'prize_pool_guarantee_enabled'
          THEN elem || jsonb_build_object(
            'description',
            'Allow organizers to lock a guaranteed prize from their wallet at create. Paid cups use the larger of entry nets and the guarantee. A free cup with a cash prize uses the locked guarantee as the pot, and that lock is required. Requires prize pool display.'
          )
        ELSE elem
      END
    ), '[]'::jsonb)
    FROM jsonb_array_elements(COALESCE(value->'toggles', '[]'::jsonb)) AS elem
  )
),
updated_at = NOW()
WHERE key = 'feature_flag_catalog';

UPDATE platform_settings
SET value = COALESCE(value, '{}'::jsonb) || jsonb_build_object(
  'prize_pool_display_flag_blurb',
  'When on, paid cups can show current pot and if-full amounts on event cards. When Free cup cash prizes is also on, a free cup can show a cash pot if prize display is turned on for that cup.',
  'prize_pool_guarantee_flag_blurb',
  'When on, organizers can lock a guaranteed prize from their wallet at create. Paid cups use the larger of entry nets and the guarantee. A free cup with a cash prize uses the locked guarantee as the pot. Requires prize pool display.'
),
updated_at = NOW()
WHERE key = 'events_admin_chrome';
