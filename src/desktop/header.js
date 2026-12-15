// KovaX Desktop — the ONLY import block in the bundle.
// build.py allows exactly these three specifiers and requires that every symbol
// imported here is actually used by app.js (no unused imports, no JSX).
import {
  Badge,
  Button,
  Codicon,
  PALETTE_AREA,
  ROUTES_AREA,
  SIDEBAR_NAV_AREA,
  host
} from '@hermes/plugin-sdk'
import { useEffect, useMemo, useRef, useState } from 'react'
import { jsx, jsxs } from 'react/jsx-runtime'
