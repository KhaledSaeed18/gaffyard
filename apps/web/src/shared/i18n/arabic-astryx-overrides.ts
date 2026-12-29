/**
 * The messages that the Arabic catalogue of Astryx 0.7.36 does not have. Without them a screen reader
 * would read English there. A test compares the catalogues, so an upgrade shows which to add or drop.
 */
export const arabicAstryxOverrides = {
  '@astryx.chart.bottomAxisTitle': 'المحور السفلي: {title}',
  '@astryx.chart.leftAxisTitle': 'المحور الأيسر: {title}',
  '@astryx.chart.heatmapTableCaption': '{label}: {series}',
  '@astryx.chart.dataSummaryCaption': 'ملخص بيانات {label}',
  '@astryx.chart.dataSummaryEntry':
    '{name}: {points, number} {points, plural, zero {نقاط} one {نقطة} two {نقطتان} few {نقاط} many {نقطةً} other {نقطة}}، من {min} عند {minPlace} إلى {max} عند {maxPlace}، المفقود: {missing, number}',
  '@astryx.chart.dataSummaryEntryNoValues':
    '{name}: {points, number} {points, plural, zero {نقاط} one {نقطة} two {نقطتان} few {نقاط} many {نقطةً} other {نقطة}}، المفقود: {missing, number}',
  '@astryx.chart.heatmapCellPlace': '{column}، {row}',
  '@astryx.chart.heatmapName': 'خريطة حرارية',
  '@astryx.chart.heatmapNameNumbered': 'خريطة حرارية {position, number}',
  '@astryx.list.reorderHintKeyboard':
    'اضغط على مفتاح المسافة أو Enter، ثم على مفاتيح الأسهم لنقل هذا العنصر موضعًا واحدًا في كل مرة. اضغط على Escape عند الانتهاء.',
  '@astryx.list.reorderNotMoved': 'لا يمكن نقل {label}',
  '@astryx.richTextEditor.selectionToolbar.label': 'النص المحدد',
  '@astryx.richTextEditor.linkPopover.label': 'رابط',
  '@astryx.richTextEditor.linkPopover.openInNewTab': 'فتح في علامة تبويب جديدة',
  '@astryx.richTextEditor.linkPopover.edit': 'تعديل الرابط',
} as const;
