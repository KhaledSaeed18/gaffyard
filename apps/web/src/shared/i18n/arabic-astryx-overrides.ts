/**
 * The messages that the Arabic catalogue of Astryx 0.7.35 does not have. Without them a screen reader
 * would read English there. A test compares the catalogues, so an upgrade shows which to add or drop.
 */
export const arabicAstryxOverrides = {
  '@astryx.chart.bottomAxisTitle': 'المحور السفلي: {title}',
  '@astryx.chart.leftAxisTitle': 'المحور الأيسر: {title}',
  '@astryx.list.reorderHintKeyboard':
    'اضغط على مفتاح المسافة أو Enter، ثم على مفاتيح الأسهم لنقل هذا العنصر موضعًا واحدًا في كل مرة. اضغط على Escape عند الانتهاء.',
  '@astryx.list.reorderNotMoved': 'لا يمكن نقل {label}',
  '@astryx.richTextEditor.selectionToolbar.label': 'النص المحدد',
  '@astryx.richTextEditor.linkPopover.label': 'رابط',
  '@astryx.richTextEditor.linkPopover.openInNewTab': 'فتح في علامة تبويب جديدة',
  '@astryx.richTextEditor.linkPopover.edit': 'تعديل الرابط',
} as const;
