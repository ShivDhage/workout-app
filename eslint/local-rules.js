// Rules for mistakes this app has made that no published plugin catches.
const isFunction = (n) =>
  n.type === 'FunctionDeclaration' || n.type === 'FunctionExpression' || n.type === 'ArrowFunctionExpression';

const nameOf = (fn) => fn.id?.name ?? (fn.parent.type === 'VariableDeclarator' ? fn.parent.id.name : undefined);

const isRender = (name) => /^[A-Z]/.test(name ?? '') || /^use[A-Z]/.test(name ?? '');

/** Reads the clock: localDate(), nowIso(), new Date(), Date.now(). */
const readsClock = (node) =>
  node.type === 'NewExpression'
    ? node.callee.name === 'Date' && node.arguments.length === 0
    : node.arguments.length === 0 &&
      (['localDate', 'nowIso'].includes(node.callee.name) ||
        (node.callee.type === 'MemberExpression' &&
          node.callee.object.name === 'Date' &&
          node.callee.property.name === 'now'));

const RUNS_NOW = /^(useState|useMemo|memo|map|flatMap|filter|find|findIndex|some|every|reduce|sort)$/;

/** React Compiler caches these, so a screen left open past midnight keeps yesterday's date. */
const noClockInRender = {
  meta: {
    type: 'problem',
    schema: [],
    messages: { clock: 'The clock is read while rendering and then cached. Use useToday() or useNow().' },
  },
  create(context) {
    const check = (node) => {
      if (!readsClock(node)) return;
      let fn = node.parent;
      while (fn && !isFunction(fn)) fn = fn.parent;
      // The body of a component or hook, or a callback that runs while rendering, such as one given to map().
      while (
        fn &&
        fn.parent.type === 'CallExpression' &&
        RUNS_NOW.test(fn.parent.callee.name ?? fn.parent.callee.property?.name)
      ) {
        if (fn.parent.callee.name === 'memo') return context.report({ node, messageId: 'clock' });
        fn = fn.parent;
        while (fn && !isFunction(fn)) fn = fn.parent;
      }
      if (fn && isRender(nameOf(fn))) context.report({ node, messageId: 'clock' });
    };
    return { CallExpression: check, NewExpression: check };
  },
};

const attribute = (element, name) => element.attributes.find((a) => a.type === 'JSXAttribute' && a.name.name === name);

/** A button with no text inside needs a spoken name, and every button needs its role. */
const buttonNeedsName = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      role: 'A Pressable or Press with onPress needs accessibilityRole.',
      name: 'This button has no text, so VoiceOver has nothing to say. Add accessibilityLabel.',
    },
  },
  create(context) {
    // Anything we cannot see into (a component, {children}) counts as text, to avoid false alarms. Icons never do.
    const hasText = (node) =>
      node.type === 'JSXElement'
        ? !['Icon', 'View', 'Svg'].includes(node.openingElement.name.name) || node.children.some(hasText)
        : node.type === 'JSXExpressionContainer'
          ? !/^\s*\{?\s*(\w+\s*&&\s*)?<(Icon|Svg)\b[^>]*\/>\s*\}?\s*$/.test(context.sourceCode.getText(node))
          : node.type === 'JSXText'
            ? node.value.trim() !== ''
            : true;
    return {
      JSXElement(node) {
        const el = node.openingElement;
        if (!['Pressable', 'Press'].includes(el.name.name) || !attribute(el, 'onPress')) return;
        if (el.attributes.some((a) => a.type === 'JSXSpreadAttribute') || attribute(el, 'aria-hidden')) return;
        if (attribute(el, 'accessible')?.value?.expression?.value === false) return;
        if (!attribute(el, 'accessibilityRole')) context.report({ node: el, messageId: 'role' });
        if (!attribute(el, 'accessibilityLabel') && !node.children.some(hasText))
          context.report({ node: el, messageId: 'name' });
      },
    };
  },
};

module.exports = { rules: { 'no-clock-in-render': noClockInRender, 'button-needs-name': buttonNeedsName } };
