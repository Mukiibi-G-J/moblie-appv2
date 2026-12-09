import {toPrinterText, compileDocumentToEscPosBytes} from '../compileToEscPos';
test('receipt text is plain ASCII for thermal printers', () => {
  expect(toPrinterText('—')).toBe('-');
  expect(toPrinterText('Café “Né” – 5×2…')).toBe('Cafe "Ne" - 5x2...');
  expect(toPrinterText('Mobile Money 📱')).toBe('Mobile Money ?');
  const bytes = compileDocumentToEscPosBytes({nodes: [{type: 'row', left: '—', right: 'UGX 30,000'}]} as any);
  const text = String.fromCharCode(...bytes.filter(b => b >= 0x20 && b < 0x7f));
  expect(text).toContain('-                     UGX 30,000');
});
