// DOM interactions only. The host owns guide geometry, clamping, and persistence.
export function createGuideEditor({
  referenceLine,
  markerLayer,
  panel,
  getModel,
  onMove,
  onCommit,
  onModeChange,
  onEnabledChange,
  onOneTimeChange,
  onEditingChange,
  onPreview,
  onUndo,
  onRedo,
  onReset
}) {
  const doc = panel.ownerDocument;
  const view = doc.defaultView;
  const control = id => {
    const element = panel.querySelector(`#${id}`);
    if (!element) throw new Error(`Guide editor is missing #${id}.`);
    return element;
  };
  const ui = {
    select: control('guide-select'),
    position: control('guide-position'),
    referenceControl: control('guide-reference-control'),
    spanControls: control('guide-span-controls'),
    start: control('guide-start'),
    end: control('guide-end'),
    length: control('guide-length'),
    part: control('guide-part'),
    enabled: control('guide-enabled'),
    enabledStatus: control('guide-enabled-status'),
    once: control('guide-once'),
    onceStatus: control('guide-once-status'),
    up: control('guide-up'),
    down: control('guide-down'),
    following: control('guide-following'),
    followingStatus: control('guide-following-status'),
    preview: control('guide-preview'),
    undo: control('guide-undo'),
    redo: control('guide-redo'),
    reset: control('guide-reset'),
    close: control('guide-editor-close'),
    title: control('guide-editor-title'),
    hint: control('guide-editor-hint'),
    status: control('guide-adjustment-status')
  };
  const firstSeenOrder = new Map();
  let selectedId = 'lamp-end';
  let selectedPart = 'body';
  let editing = !panel.hidden;
  let editingField = null;
  let drag = null;
  let suppressedClick = null;

  const format = value => String(Math.round(value * 100) / 100);

  function captureSnapshot() {
    // The public model is plain data. Keep its drag-start positions unchanged
    // even if the host updates an existing positions object in place.
    return JSON.parse(JSON.stringify(getModel()));
  }

  function guides(model) {
    const spans = model.sequence.spans;
    const lamp = spans.find(span => span.id === 'lamp-end');
    const text = spans.filter(span => span.id !== 'lamp-end');
    for (const span of text) {
      if (!firstSeenOrder.has(span.id)) firstSeenOrder.set(span.id, firstSeenOrder.size);
    }
    text.sort((a, b) => {
      const rank = marker => /^\d+$/.test(String(marker.code))
        ? Number(marker.code) : firstSeenOrder.get(marker.id);
      return rank(a) - rank(b);
    });
    return [
      { id: 'reference', name: 'Reference line', position: model.referenceTop },
      {
        ...lamp,
        id: 'lamp-end',
        name: `L · ${lamp?.label || 'Lamp fade'}`,
        position: lamp?.end ?? model.sequence.lampEnd
      },
      ...text.map(span => ({
        ...span,
        name: `${span.id === 'intelligence-peak' ? '00–01' : span.code ?? String(firstSeenOrder.get(span.id)).padStart(2, '0')} · ${span.label}`,
        position: span.end
      }))
    ];
  }

  function selectedGuide(model = getModel()) {
    return guides(model).find(guide => guide.id === selectedId);
  }

  function announcePosition() {
    const guide = selectedGuide();
    if (!guide) return;
    ui.status.textContent = guide.id === 'reference'
      ? `${guide.name}: ${format(guide.position)} pixels from the top of the viewport.`
      : `${guide.name}: starts at ${format(guide.start)} and ends at ${format(guide.end)} pixels of scrolling; ${format(guide.end - guide.start)} pixel span.`;
  }

  function refresh() {
    const model = getModel();
    const entries = guides(model);
    if (!entries.some(guide => guide.id === selectedId)) selectedId = 'lamp-end';
    const options = new Map([...ui.select.options].map(option => [option.value, option]));
    entries.forEach((guide, index) => {
      let option = options.get(guide.id);
      if (!option) {
        option = doc.createElement('option');
        option.value = guide.id;
      }
      const name = `${guide.name}${guide.enabled === false ? ' · Disabled' : ''}`;
      if (option.textContent !== name) option.textContent = name;
      if (ui.select.options[index] !== option) ui.select.insertBefore(option, ui.select.options[index] || null);
      options.delete(guide.id);
    });
    for (const option of options.values()) option.remove();
    ui.select.value = selectedId;

    const selected = entries.find(guide => guide.id === selectedId);
    const reference = selectedId === 'reference';
    ui.referenceControl.hidden = !reference;
    ui.spanControls.hidden = reference;
    ui.enabled.hidden = reference;
    ui.once.hidden = reference;
    if (editingField !== 'position') ui.position.value = format(selected.position);
    ui.position.setAttribute('aria-label', `${selected.name} position in pixels`);
    if (!reference) {
      if (editingField !== 'start') ui.start.value = format(selected.start);
      if (editingField !== 'end') ui.end.value = format(selected.end);
      ui.start.setAttribute('aria-label', `${selected.name} start in pixels`);
      ui.end.setAttribute('aria-label', `${selected.name} end in pixels`);
      ui.length.textContent = `${format(selected.end - selected.start)} px`;
      ui.enabled.setAttribute('aria-pressed', String(selected.enabled !== false));
      ui.enabledStatus.textContent = selected.enabled !== false ? 'On' : 'Off';
      ui.once.setAttribute('aria-pressed', String(!!selected.oneTime));
      ui.onceStatus.textContent = selected.oneTime ? 'On' : 'Off';
    }
    ui.part.value = selectedPart;
    ui.title.textContent = selected.name;
    ui.following.setAttribute('aria-pressed', String(!!model.moveFollowing));
    ui.followingStatus.textContent = model.moveFollowing ? 'On' : 'Off';
    ui.undo.disabled = !model.canUndo;
    ui.redo.disabled = !model.canRedo;
    const movement = model.moveFollowing
      ? 'Move the selection and following areas together.'
      : 'Move only the selected edge or area.';
    const position = reference
      ? 'Its position is measured from the top of the viewport.'
      : 'Start and end are scroll positions; areas may overlap.';
    const disabled = !reference && selected.enabled === false
      ? ' This animation is disabled; its saved range remains editable.' : '';
    ui.hint.textContent = `${movement} ${position} Up and Down move 1 px; hold Shift to move 10 px.${disabled}`;
    ui.preview.textContent = reference ? 'Preview reference' : selectedPart === 'start' ? 'Preview start' : 'Preview end';

    const nodes = [
      referenceLine,
      ...referenceLine.querySelectorAll('[data-guide-id]'),
      ...markerLayer.querySelectorAll('[data-guide-id]')
    ];
    for (const node of nodes) {
      const id = node === referenceLine ? 'reference' : node.dataset.guideId;
      const active = id === selectedId;
      node.dataset.selected = String(active);
      node.dataset.activePart = String(active && (node.dataset.guidePart || 'body') === selectedPart);
      if (node.tagName === 'BUTTON') node.setAttribute('aria-pressed', String(active));
    }
  }

  function open(id = 'lamp-end', part = 'body') {
    if (id === 'sequence-start') { id = 'intelligence-peak'; part = 'start'; }
    if (drag && (drag.id !== id || drag.part !== part)) finishDrag();
    const entries = guides(getModel());
    selectedId = entries.some(guide => guide.id === id) ? id : 'lamp-end';
    selectedPart = ['start', 'end', 'body'].includes(part) ? part : 'body';
    editingField = null;
    panel.hidden = false;
    if (!editing) {
      editing = true;
      onEditingChange(true);
    }
    refresh();
  }

  function close() {
    finishInteraction();
    panel.hidden = true;
    if (editing) {
      editing = false;
      onEditingChange(false);
    }
    refresh();
  }

  function moveBy(delta, part = selectedPart) {
    if (!Number.isFinite(delta) || delta === 0) {
      refresh();
      return;
    }
    finishDrag();
    const snapshot = captureSnapshot();
    onMove({ id: selectedId, part: selectedId === 'reference' ? 'body' : part, delta, snapshot });
    refresh();
    onCommit();
    refresh();
    announcePosition();
  }

  function commitField(field = editingField) {
    if (!field) return;
    editingField = null;
    const desired = ui[field].valueAsNumber;
    const selected = selectedGuide();
    if (!selected || !Number.isFinite(desired)) {
      refresh();
      return;
    }
    const part = field === 'position' ? 'body' : field;
    selectedPart = part;
    moveBy(desired - selected[field], part);
  }

  function finishInteraction() {
    finishDrag();
    if (editingField) commitField();
    editingField = null;
    refresh();
  }

  function historyAction(action) {
    // Commit a live gesture first so Undo treats its complete movement as one
    // history entry. The host owns history and persistence for these actions.
    finishInteraction();
    const model = getModel();
    if ((action === 'undo' && !model.canUndo) || (action === 'redo' && !model.canRedo)) {
      ui.status.textContent = `No guide changes to ${action}.`;
      return;
    }
    if (action === 'undo') onUndo();
    else if (action === 'redo') onRedo();
    else onReset();
    editingField = null;
    refresh();
    ui.status.textContent = action === 'undo' ? 'Undid the last guide change.'
      : action === 'redo' ? 'Redid the guide change.' : 'Guide defaults restored.';
  }

  function guideTarget(event, root) {
    const target = event.target?.closest?.('[data-guide-id]');
    if (target && root.contains(target)) {
      const part = target.dataset.guidePart || 'body';
      return { id: target.dataset.guideId, part, node: target };
    }
    return root === referenceLine ? { id: 'reference', part: 'body', node: referenceLine } : null;
  }

  function applyDrag(clientY) {
    if (!drag) return;
    drag.clientY = clientY;
    const position = clientY + (drag.id === 'reference' ? 0 : view.scrollY);
    const delta = Math.round(position - drag.start);
    if (delta === drag.delta) return;
    drag.delta = delta;
    drag.moved = true;
    onMove({ id: drag.id, part: drag.part, delta, snapshot: drag.snapshot });
    refresh();
  }

  function finishDrag() {
    if (!drag) return;
    const finished = drag;
    drag = null;
    finished.root.classList.remove('is-dragging');
    finished.node.classList.remove('is-dragging');
    doc.body.classList.remove('is-guide-dragging');
    if (finished.previousMinHeight) {
      doc.body.style.setProperty('--guide-drag-min-height', finished.previousMinHeight, finished.previousMinHeightPriority);
    } else {
      doc.body.style.removeProperty('--guide-drag-min-height');
    }
    try {
      if (finished.root.hasPointerCapture(finished.pointerId)) finished.root.releasePointerCapture(finished.pointerId);
    } catch {
      // Cancellation can release capture before the terminal event is delivered.
    }
    if (finished.moved) {
      suppressedClick = { id: finished.id, until: Date.now() + 400 };
      onCommit();
      announcePosition();
    }
    refresh();
  }

  function pointerDown(event, root) {
    if (drag || event.button !== 0 || event.isPrimary === false) return;
    const target = guideTarget(event, root);
    if (!target) return;
    event.preventDefault();
    event.stopPropagation();
    if (editingField) commitField();
    open(target.id, target.part);
    const previousMinHeight = doc.body.style.getPropertyValue('--guide-drag-min-height');
    const previousMinHeightPriority = doc.body.style.getPropertyPriority('--guide-drag-min-height');
    const minimumHeight = Math.max(doc.documentElement.scrollHeight, doc.body.scrollHeight);
    // Changing the final checkpoint must not shorten the document mid-drag and
    // turn the resulting scroll clamp into another movement of that checkpoint.
    doc.body.style.setProperty('--guide-drag-min-height', `${minimumHeight}px`);
    drag = {
      id: selectedId,
      part: selectedPart,
      node: target.node,
      root,
      pointerId: event.pointerId,
      snapshot: captureSnapshot(),
      previousMinHeight,
      previousMinHeightPriority,
      start: event.clientY + (selectedId === 'reference' ? 0 : view.scrollY),
      clientY: event.clientY,
      delta: 0,
      moved: false
    };
    root.classList.add('is-dragging');
    target.node.classList.add('is-dragging');
    doc.body.classList.add('is-guide-dragging');
    try {
      root.setPointerCapture(event.pointerId);
    } catch {
      // Document listeners also complete a drag if capture is unavailable.
    }
  }

  for (const root of [referenceLine, markerLayer]) {
    root.addEventListener('pointerdown', event => pointerDown(event, root));
    root.addEventListener('click', event => {
      const target = guideTarget(event, root);
      if (!target) return;
      event.preventDefault();
      event.stopPropagation();
      if (suppressedClick?.id === target.id && Date.now() < suppressedClick.until) return;
      suppressedClick = null;
      open(target.id, target.part);
    });
    root.addEventListener('keydown', event => {
      const target = guideTarget(event, root);
      if (!target || !['ArrowUp', 'ArrowDown', 'Enter', ' '].includes(event.key)) return;
      event.preventDefault();
      event.stopPropagation();
      open(target.id, target.part);
      if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
        moveBy((event.key === 'ArrowUp' ? -1 : 1) * (event.shiftKey ? 10 : 1));
      }
    });
    root.addEventListener('lostpointercapture', event => {
      if (drag?.pointerId === event.pointerId) finishDrag();
    });
  }

  doc.addEventListener('pointermove', event => {
    if (drag?.pointerId !== event.pointerId) return;
    event.preventDefault();
    applyDrag(event.clientY);
  }, { passive: false });
  for (const type of ['pointerup', 'pointercancel']) {
    doc.addEventListener(type, event => {
      if (drag?.pointerId !== event.pointerId) return;
      if (type === 'pointerup') applyDrag(event.clientY);
      finishDrag();
    });
  }
  view.addEventListener('scroll', () => {
    if (drag && drag.id !== 'reference') applyDrag(drag.clientY);
  }, { passive: true });
  doc.addEventListener('keydown', event => {
    if (!editing) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      close();
      return;
    }
    const target = event.target;
    if (target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA' || target?.isContentEditable
      || event.isComposing || event.altKey) return;
    const key = event.key.toLowerCase();
    const command = event.metaKey || event.ctrlKey;
    const action = command && key === 'z' ? (event.shiftKey ? 'redo' : 'undo')
      : event.ctrlKey && key === 'y' ? 'redo' : null;
    if (!action) return;
    event.preventDefault();
    event.stopPropagation();
    historyAction(action);
  }, true);

  ui.select.addEventListener('change', () => {
    const id = ui.select.value;
    finishInteraction();
    open(id);
  });
  for (const field of ['position', 'start', 'end']) {
    ui[field].addEventListener('focus', () => { editingField = field; });
    ui[field].addEventListener('input', () => { editingField = field; });
    ui[field].addEventListener('change', () => commitField(field));
    ui[field].addEventListener('blur', () => {
      if (editingField === field) commitField(field);
      refresh();
    });
    ui[field].addEventListener('keydown', event => {
      if (event.key !== 'Enter') return;
      event.preventDefault();
      event.stopPropagation();
      commitField(field);
    });
  }
  ui.part.addEventListener('change', () => {
    selectedPart = ui.part.value;
    refresh();
  });
  ui.up.addEventListener('click', event => moveBy(event.shiftKey ? -10 : -1));
  ui.down.addEventListener('click', event => moveBy(event.shiftKey ? 10 : 1));
  ui.following.addEventListener('click', () => {
    finishInteraction();
    onModeChange(!getModel().moveFollowing);
    refresh();
    onCommit();
    refresh();
  });
  ui.once.addEventListener('click', () => {
    finishInteraction();
    const selected = selectedGuide();
    if (selectedId === 'reference') return;
    onOneTimeChange(selectedId, !selected.oneTime);
    onCommit();
    refresh();
    ui.status.textContent = `${selected.name}: one-time playback ${!selected.oneTime ? 'on' : 'off'}.`;
  });
  ui.enabled.addEventListener('click', () => {
    finishInteraction();
    const selected = selectedGuide();
    if (selectedId === 'reference') return;
    const enabled = selected.enabled === false;
    onEnabledChange(selectedId, enabled);
    onCommit();
    refresh();
    ui.status.textContent = `${selected.name}: animation ${enabled ? 'enabled' : 'disabled'}.`;
  });
  ui.preview.addEventListener('click', () => {
    finishInteraction();
    onPreview(selectedId, selectedPart === 'start' ? 'start' : 'end');
    refresh();
  });
  ui.undo.addEventListener('click', () => historyAction('undo'));
  ui.redo.addEventListener('click', () => historyAction('redo'));
  ui.reset.addEventListener('click', () => historyAction('reset'));
  ui.close.addEventListener('click', close);

  refresh();
  return { open, close, refresh, finishInteraction,
    get selectedId() { return selectedId; }, get selectedPart() { return selectedPart; } };
}
