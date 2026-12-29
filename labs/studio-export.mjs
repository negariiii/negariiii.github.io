import { columns, labels, splitLines } from './studio-engine.mjs';

export const formats = {
  xlsx:['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','Excel (.xlsx)'],
  csv:['text/csv;charset=utf-8','CSV (.csv)'],
  json:['application/json;charset=utf-8','JSON (.json)'],
  feature:['text/plain;charset=utf-8','Gherkin (.feature)'],
  md:['text/markdown;charset=utf-8','Markdown (.md)']
};

const single = (value) => String(value).replace(/\s+/g,' ').trim();
const tableText = (value) => String(value).replaceAll('\\','\\\\').replaceAll('|','\\|').replace(/\r\n?|\n/g,'\\n');
const csvCell = (value) => {
  const clean = /^[\s\u0000-\u001f]*[=+\-@]/u.test(value) || /^[\t\r\n]/.test(value) ? "'" + value : value;
  return '"' + clean.replaceAll('"','""') + '"';
};
const markdown = (value) => String(value).replace(/[\\\x60*_[\]<>#]/g,'\\$&');
export const filenameFor = (feature,extension) => {
  const name = single(feature).normalize('NFKC').replace(/[<>:"/\\|?*\u0000-\u001f]/g,'-').replace(/^\.+|[. ]+$/g,'').trim().slice(0,75);
  const reserved = /^(?:CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\.|$)/i.test(name);
  return (name && !reserved ? name : 'qa-test-cases') + '.' + extension;
};

function fieldsFor(row,language) {
  return [
    row.id, row.title, row.objective, row.preconditions, row.data, row.steps.map((step,i) => (i + 1) + '. ' + step).join('\n'),
    row.expected, language.priority[row.priority], language.type[row.type], row.reference, language.method[row.method], language.basis[row.basis]
  ];
}

export function asGherkin(spec, rows, {outline = false} = {}) {
  const language = labels(spec.language), t = language.text;
  const [feature, background, scenario, scenarioOutline, given, when, then, and, but, examples] = language.gherkin;
  const stem = single(spec.fields.feature) || t.feature;
  const output = ['# language: ' + spec.language, feature + ': ' + stem];
  const shared = splitLines(spec.fields.preconditions);
  if (shared.length) {
    output.push('', '  ' + background + ': ' + language.columns.preconditions);
    shared.forEach((value,i) => output.push('    ' + (i ? and : given) + ' ' + single(value)));
  }
  for (const row of rows) {
    const tag = '@' + String(row.id).replace(/[^\w-]/g,'_');
    const useOutline = outline && Boolean(row.data.trim());
    output.push('', '  # ' + t.requirement + ' ' + single(row.reference || '—'), '  ' + tag,
      '  ' + (useOutline ? scenarioOutline : scenario) + ': ' + single(row.title));
    const ownPreconditions = splitLines(row.preconditions).filter((value) => !shared.includes(value) && value !== t.noPreconditions);
    const data = useOutline ? language.columns.data + ' <studio_data>' : (row.data ? language.columns.data + ': ' + single(row.data) : '');
    const setup = [...ownPreconditions,...(data ? [data] : [])];
    if (!setup.length && !shared.length) setup.push(t.environmentReady);
    setup.forEach((value,i) => output.push('    ' + (i ? and : given) + ' ' + single(value)));
    row.steps.forEach((step,i) => output.push('    ' + (i ? and : when) + ' ' + single(step)));
    output.push('    ' + then + ' ' + single(row.expected));
    if (row.basis === 'draft') output.push('    ' + but + ' ' + t.recordDraft);
    if (useOutline) output.push('', '    ' + examples + ':', '      | studio_data |', '      | ' + tableText(row.data) + ' |');
  }
  return output.join('\n') + '\n';
}

export async function assertGherkin(source,expectedCount) {
  if (!source.trim()) throw new Error('Add content to the Gherkin preview.');
  if (source.length > 2000000) throw new Error('The Gherkin file is too large to validate.');
  const {parseFeature} = await import('../vendor/gherkin.mjs');
  let feature;
  try { feature = parseFeature(source).feature; }
  catch (error) { throw new Error('Gherkin syntax: ' + String(error.message).slice(0,650)); }
  if (!feature) throw new Error('The Gherkin file needs a Feature.');
  const allScenarios = (children) => children.flatMap((child) => child.scenario ? [child.scenario] : child.rule ? allScenarios(child.rule.children) : []);
  const scenarios = allScenarios(feature.children);
  if (!scenarios.length || scenarios.some((scenario) => !scenario.steps.length)) {
    throw new Error('The Gherkin file needs at least one scenario with steps.');
  }
  if (expectedCount !== undefined && scenarios.length !== expectedCount) {
    throw new Error('The edited preview must contain one scenario per case in the selected export scope.');
  }
  return feature;
}

function asMarkdown(spec, rows) {
  const language = labels(spec.language);
  return ['# ' + markdown(single(spec.fields.feature)),...rows.map((row) => {
    const content = fieldsFor(row,language);
    const lines = ['## ' + markdown(row.id + ' ' + row.title)];
    for (let i=2;i<content.length;i++) {
      if (!content[i]) continue;
      if (columns[i] === 'steps') {
        lines.push('', '**' + language.columns.steps + '**',...row.steps.map((step,j) => (j + 1) + '. ' + markdown(step)));
      } else lines.push('', '**' + language.columns[columns[i]] + '**', markdown(content[i]));
    }
    return lines.join('\n');
  })].join('\n\n') + '\n';
}

const xml = (value) => String(value).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g,'')
  .replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&apos;');
const xmlHeader = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const spreadsheet = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const officeRelationship = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const packageRelationship = 'http://schemas.openxmlformats.org/package/2006/relationships';
const letters = 'ABCDEFGHIJKL';
const widths = [15,42,38,31,34,72,48,15,24,20,22,22];
const relationships = (values) => xmlHeader + '<Relationships xmlns="' + packageRelationship + '">' +
  values.map(([id,type,target]) => '<Relationship Id="' + id + '" Type="' + officeRelationship + '/' + type + '" Target="' + target + '"/>').join('') + '</Relationships>';

function styleFile() {
  const fills = ['EAF2ED','FCE3DF','FFF0D7','EFF5E3'].map((value) =>
    '<fill><patternFill patternType="solid"><fgColor rgb="FF' + value + '"/><bgColor indexed="64"/></patternFill></fill>').join('');
  const base = (font,fill,alignment) => '<xf numFmtId="0" fontId="' + font + '" fillId="' + fill + '" borderId="0" xfId="0" applyAlignment="1" applyFill="1"><alignment ' + alignment + '/></xf>';
  const normal = 'vertical="top" wrapText="1"';
  return xmlHeader + '<styleSheet xmlns="' + spreadsheet + '">' +
    '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts>' +
    '<fills count="7"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF183B30"/><bgColor indexed="64"/></patternFill></fill>' + fills + '</fills>' +
    '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
    '<cellXfs count="7">' + base(0,0,normal) + base(1,2,'vertical="center" wrapText="1"') +
    [3,4,5,6,0].map((fill) => base(0,fill,normal)).join('') + '</cellXfs>' +
    '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
}

async function asSpreadsheet(spec,rows) {
  const {zipSync,strToU8} = await import('../vendor/fflate.mjs');
  const language = labels(spec.language);
  const values = [language.headings,...rows.map((row) => fieldsFor(row,language))];
  const sheetRows = values.map((fields,index) => {
    const id = index + 1;
    const wrapped = Math.max(...fields.map((value,column) => value.split('\n').reduce((total,line) => total + Math.max(1,Math.ceil(line.length / widths[column])),0)));
    const height = index ? Math.min(290,Math.max(31,wrapped * 16)) : 28;
    const cells = fields.map((value,column) => {
      const row = rows[index - 1];
      const priorityStyles = {critical:3,high:4,medium:5,low:6};
      const style = index === 0 ? 1 : column === 7 ? priorityStyles[row.priority] : index % 2 === 0 ? 2 : 0;
      return '<c r="' + letters[column] + id + '" s="' + style + '" t="inlineStr"><is><t xml:space="preserve">' + xml(value) + '</t></is></c>';
    });
    return '<row r="' + id + '" ht="' + height + '" customHeight="1">' + cells.join('') + '</row>';
  });
  const worksheet =
    '<worksheet xmlns="' + spreadsheet + '"><dimension ref="A1:L' + values.length + '"/>' +
    '<sheetViews><sheetView workbookViewId="0" showGridLines="0"' + (language.direction === 'rtl' ? ' rightToLeft="1"' : '') + '><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A2" sqref="A2"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="19"/>' +
    '<cols>' + widths.map((width,i) => '<col min="' + (i+1) + '" max="' + (i+1) + '" width="' + width + '" customWidth="1"/>').join('') + '</cols><sheetData>' +
    sheetRows.join('') + '</sheetData><autoFilter ref="A1:L' + values.length + '"/></worksheet>';
  const contentType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
  const files = {
    '[Content_Types].xml':xmlHeader + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/xl/workbook.xml" ContentType="' + contentType + 'sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="' + contentType + 'styles+xml"/>' +
      '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="' + contentType + 'worksheet+xml"/></Types>',
    '_rels/.rels':relationships([['rId1','officeDocument','xl/workbook.xml']]),
    'xl/workbook.xml':xmlHeader + '<workbook xmlns="' + spreadsheet + '" xmlns:r="' + officeRelationship + '"><sheets><sheet name="Test cases" sheetId="1" r:id="rId1"/></sheets></workbook>',
    'xl/_rels/workbook.xml.rels':relationships([['rId1','worksheet','worksheets/sheet1.xml'],['rId2','styles','styles.xml']]),
    'xl/styles.xml':styleFile(),
    'xl/worksheets/sheet1.xml':xmlHeader + worksheet
  };
  return zipSync(Object.fromEntries(Object.entries(files).map(([name,value]) => [name,strToU8(value)])),{level:6});
}

export async function exportFile(format,spec,rows,options={}) {
  if (!Object.hasOwn(formats,format) || !rows.length) throw new Error('Choose a format and at least one case.');
  const language = labels(spec.language);
  let contents;
  if (format === 'xlsx') contents = await asSpreadsheet(spec,rows);
  else if (format === 'csv') contents = '\uFEFF' + [language.headings,...rows.map((row) => fieldsFor(row,language))].map((line) => line.map(csvCell).join(',')).join('\r\n') + '\r\n';
  else if (format === 'json') contents = JSON.stringify({schemaVersion:1,feature:spec.fields.feature,language:spec.language,cases:rows},null,2) + '\n';
  else if (format === 'md') contents = asMarkdown(spec,rows);
  else {
    contents = options.gherkinText ?? asGherkin(spec,rows,options);
    await assertGherkin(contents,rows.length);
  }
  return {filename:filenameFor(spec.fields.feature,format),mime:formats[format][0],contents};
}
