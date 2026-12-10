/**
 * Sends the browser to PayHere's hosted checkout (or the development simulator) by posting the fields that
 * Payment Service signed, the way PayHere expects. Nothing here is secret: the merchant secret stays on the server.
 */
export function postToPayHere(
  document: Document,
  actionUrl: string,
  fields: Record<string, string>,
): void {
  const form = document.createElement('form');
  form.method = 'post';
  form.action = actionUrl;
  form.style.display = 'none';
  for (const [name, value] of Object.entries(fields)) {
    const input = document.createElement('input');
    input.type = 'hidden';
    input.name = name;
    input.value = value;
    form.appendChild(input);
  }
  document.body.appendChild(form);
  form.submit();
}
