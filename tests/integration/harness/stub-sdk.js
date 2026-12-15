// Standalone stub of @hermes/plugin-sdk for the QA browser harness.
// Only the symbols the generated plugin imports are provided. It replaces the
// host shell (route mounting, nav, palette, storage, REST bridge) while the
// plugin's own UI, engine, renderer and audio code run unmodified.
import React from 'react';

const h = React.createElement;

export const ROUTES_AREA = 'routes';
export const SIDEBAR_NAV_AREA = 'sidebar-nav';
export const PALETTE_AREA = 'palette';

export function Badge(props) {
  const cls = 'kvx-sdk-badge' + (props.variant ? ' kvx-sdk-badge-' + props.variant : '');
  return h('span', { className: cls, title: props.title, children: props.children });
}

export function Button(props) {
  const cls = 'kvx-sdk-btn' + (props.variant ? ' kvx-sdk-btn-' + props.variant : '') +
    (props.className ? ' ' + props.className : '');
  return h('button', {
    type: 'button',
    className: cls,
    disabled: !!props.disabled,
    title: props.title,
    onClick: props.onClick,
    'aria-label': props['aria-label'],
    children: props.children
  });
}

const GLYPHS = {
  home: '⌂', 'list-unordered': '☰', checklist: '☑', milestone: '⚑', graph: '▤',
  beaker: '⚗', 'settings-gear': '⚙', target: '◎', play: '▶', piano: '♪'
};

export function Codicon(props) {
  const size = props.size || 14;
  return h('span', {
    className: 'codicon kvx-codicon',
    'aria-hidden': 'true',
    style: { fontSize: Math.round(size * 0.9) + 'px', display: 'inline-block', width: size + 'px', textAlign: 'center' },
    children: GLYPHS[props.name] || '•'
  });
}

export const host = {
  navigate(path) { window.__KOVAX_NAVIGATED = path; },
  notify(msg) { try { console.log('[host.notify]', msg && msg.message); } catch (e) { /* ignore */ } }
};
