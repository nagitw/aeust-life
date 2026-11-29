#!/usr/bin/env bash
# Read-only guard, sourced by rollback and exercised with mocked systemctl in tests.
assert_bot_stopped() {
  local properties state='' substate='' job='unknown' line
  if ! properties=$(systemctl show aeust-ticket --no-pager --property=ActiveState,SubState,Job); then
    return 1
  fi
  while IFS= read -r line; do
    case "$line" in
      ActiveState=*) state=${line#ActiveState=} ;;
      SubState=*) substate=${line#SubState=} ;;
      Job=*) job=${line#Job=} ;;
    esac
  done <<< "$properties"
  [[ "$state" == inactive && "$substate" == dead && ( "$job" == 0 || -z "$job" ) ]]
}
