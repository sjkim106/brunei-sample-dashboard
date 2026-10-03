import React from 'react';
import parse, { attributesToProps, domToReact } from 'html-react-parser';
import serialize from 'dom-serializer';
import ReportTable from '../features/events/ReportTable.jsx';
import { usePreferences } from '../preferences.js';

const mapIslands = new Set(['map-wrap', 'ops-gis-stage', 'dh-map-stage', 'w2-map-stage', 'va-map-wrap']);
const attributeLabels = ['title', 'aria-label', 'placeholder', 'alt', 'label'];

/** Domain templates become React elements. Only Leaflet-owned map subtrees stay imperative. */
export default function HtmlView({ html = '', engine }) {
  const { t } = usePreferences();
  const options = {
    replace(node) {
      if (node.type === 'text') return node.data ? <>{t(node.data)}</> : <></>;
      if (node.type !== 'tag') return undefined;
      if (['script', 'iframe'].includes(node.name)) return <></>;
      const attrs = node.attribs || {};
      const classes = (attrs.class || '').split(/\s+/);
      const props = attributesToProps(attrs);
      for (const attribute of attributeLabels) if (props[attribute]) props[attribute] = t(props[attribute]);
      if (node.name === 'title') return React.createElement('title', props, t(node.children.map(child => child.data || '').join('')));
      if (classes.some(name => mapIslands.has(name)) || attrs.id === 'v2-water-flow-status') {
        // Map SDKs move controls and own marker/popup DOM. React owns their boundary.
        return React.createElement(node.name, { ...props, 'data-imperative': 'map',
          dangerouslySetInnerHTML: { __html: node.children.map(child => serialize(child)).join('') } });
      }
      if (engine && classes.includes('dh-report-table')) {
        const eventId = new URLSearchParams(location.search).get('case');
        if (eventId) return <ReportTable bodyOnly reports={engine.getReportRows(eventId)} eventId={eventId} t={t}
          onOpenReport={engine.openReport} onShowMap={id => engine.command('dh-select-report', { id })} />;
      }
      if (node.name === 'option') {
        const rawText = node.children.filter(child => child.type === 'text').map(child => child.data).join('');
        props.value = attrs.value ?? rawText;
        delete props.selected;
      }
      if (node.name === 'select') {
        const allOptions = [];
        const visit = children => children.forEach(child => {
          if (child.name === 'option') allOptions.push(child);
          if (child.children) visit(child.children);
        });
        visit(node.children);
        const selected = allOptions.find(option => Object.hasOwn(option.attribs || {}, 'selected')) || allOptions[0];
        if (selected) props.defaultValue = selected.attribs.value ?? selected.children.map(child => child.data || '').join('');
        delete props.value;
      }
      if (node.name === 'input') {
        if (props.value !== undefined) { props.defaultValue = props.value; delete props.value; }
        if (props.checked !== undefined) { props.defaultChecked = props.checked; delete props.checked; }
      }
      if (node.name === 'textarea') {
        props.defaultValue = node.children.map(child => child.data || '').join('');
        return React.createElement('textarea', props);
      }
      if (['input', 'img', 'br', 'hr', 'source', 'wbr', 'area', 'col', 'embed', 'link', 'meta', 'param', 'track'].includes(node.name)) {
        return React.createElement(node.name, props);
      }
      if (attrs.translate === 'no' || Object.hasOwn(attrs, 'data-no-translate') || node.name === 'pre' || node.name === 'code') {
        return React.createElement(node.name, { ...props, dangerouslySetInnerHTML: { __html: node.children.map(child => serialize(child)).join('') } });
      }
      return React.createElement(node.name, props, domToReact(node.children || [], options));
    },
  };
  return <>{parse(html, options)}</>;
}
