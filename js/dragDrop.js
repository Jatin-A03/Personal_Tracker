/**
 * Drag-and-drop, touch-pointer, and keyboard reordering for unfinished tasks.
 * Only operates on pending task cards inside the pending task list container.
 */
(function (global) {
  "use strict";

  function clearDropIndicators(listElement) {
    const cards = listElement.querySelectorAll(".task-card");
    cards.forEach((card) => {
      card.classList.remove("drag-over-above", "drag-over-below", "is-dragging");
    });
  }

  function findDropTarget(listElement, clientY, draggedId) {
    const cards = Array.from(listElement.querySelectorAll(".task-card")).filter(
      (card) => card.dataset.taskId !== draggedId
    );

    if (cards.length === 0) return null;

    for (const card of cards) {
      const rect = card.getBoundingClientRect();
      const midpoint = rect.top + rect.height / 2;
      if (clientY < midpoint) {
        return { card, position: "above" };
      }
    }

    return { card: cards[cards.length - 1], position: "below" };
  }

  function computeNewOrder(listElement, draggedId, target) {
    const ids = Array.from(listElement.querySelectorAll(".task-card"))
      .map((card) => card.dataset.taskId)
      .filter((id) => id && id !== draggedId);

    if (!target) {
      return [...ids, draggedId];
    }

    const targetId = target.card.dataset.taskId;
    const targetIdx = ids.indexOf(targetId);
    if (targetIdx === -1) {
      return [...ids, draggedId];
    }

    const insertIdx = target.position === "above" ? targetIdx : targetIdx + 1;
    ids.splice(insertIdx, 0, draggedId);
    return ids;
  }

  /**
   * Attaches reordering handlers to the pending list container.
   * Calls `onReorder(orderedIds, focusTaskId)` whenever order changes.
   */
  function initPendingDragDrop(listElement, onReorder) {
    let draggedId = null;
    let currentTarget = null;

    // --- Desktop HTML5 Drag & Drop ---
    listElement.addEventListener("dragstart", (event) => {
      const card = event.target.closest(".task-card");
      if (!card || card.dataset.draggable !== "true") {
        event.preventDefault();
        return;
      }

      draggedId = card.dataset.taskId;
      card.classList.add("is-dragging");

      if (event.dataTransfer) {
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/plain", draggedId);
      }
    });

    listElement.addEventListener("dragover", (event) => {
      if (!draggedId) return;
      event.preventDefault();
      if (event.dataTransfer) {
        event.dataTransfer.dropEffect = "move";
      }

      const nextTarget = findDropTarget(listElement, event.clientY, draggedId);
      clearDropIndicators(listElement);

      const draggedCard = listElement.querySelector(
        `.task-card[data-task-id="${CSS.escape(draggedId)}"]`
      );
      if (draggedCard) {
        draggedCard.classList.add("is-dragging");
      }

      if (nextTarget) {
        nextTarget.card.classList.add(
          nextTarget.position === "above" ? "drag-over-above" : "drag-over-below"
        );
      }
      currentTarget = nextTarget;
    });

    listElement.addEventListener("dragleave", (event) => {
      if (!listElement.contains(event.relatedTarget)) {
        const cards = listElement.querySelectorAll(".task-card");
        cards.forEach((card) =>
          card.classList.remove("drag-over-above", "drag-over-below")
        );
      }
    });

    listElement.addEventListener("drop", (event) => {
      if (!draggedId) return;
      event.preventDefault();

      const dropTarget =
        currentTarget || findDropTarget(listElement, event.clientY, draggedId);
      const nextIds = computeNewOrder(listElement, draggedId, dropTarget);

      clearDropIndicators(listElement);
      draggedId = null;
      currentTarget = null;

      onReorder(nextIds);
    });

    listElement.addEventListener("dragend", () => {
      clearDropIndicators(listElement);
      draggedId = null;
      currentTarget = null;
    });

    // --- Touch Pointer Drag on Drag Handle (Mobile / Tablet) ---
    let touchDragId = null;
    let touchTarget = null;

    listElement.addEventListener("pointerdown", (event) => {
      if (event.pointerType !== "touch") return;
      const handle = event.target.closest(".drag-handle");
      if (!handle) return;

      const card = handle.closest(".task-card");
      if (!card || card.dataset.draggable !== "true") return;

      event.preventDefault();
      touchDragId = card.dataset.taskId;
      card.classList.add("is-dragging");
      handle.setPointerCapture(event.pointerId);
    });

    listElement.addEventListener("pointermove", (event) => {
      if (!touchDragId || event.pointerType !== "touch") return;

      const nextTarget = findDropTarget(listElement, event.clientY, touchDragId);
      clearDropIndicators(listElement);

      const draggedCard = listElement.querySelector(
        `.task-card[data-task-id="${CSS.escape(touchDragId)}"]`
      );
      if (draggedCard) {
        draggedCard.classList.add("is-dragging");
      }

      if (nextTarget) {
        nextTarget.card.classList.add(
          nextTarget.position === "above" ? "drag-over-above" : "drag-over-below"
        );
      }
      touchTarget = nextTarget;
    });

    const finishTouchDrag = (event) => {
      if (!touchDragId || event.pointerType !== "touch") return;

      const nextIds = computeNewOrder(listElement, touchDragId, touchTarget);
      clearDropIndicators(listElement);
      touchDragId = null;
      touchTarget = null;

      onReorder(nextIds);
    };

    listElement.addEventListener("pointerup", finishTouchDrag);
    listElement.addEventListener("pointercancel", () => {
      if (!touchDragId) return;
      clearDropIndicators(listElement);
      touchDragId = null;
      touchTarget = null;
    });

    // --- Keyboard Reordering on Drag Handle (Accessibility) ---
    listElement.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
      const handle = event.target.closest(".drag-handle");
      if (!handle) return;

      const card = handle.closest(".task-card");
      if (!card || card.dataset.draggable !== "true") return;

      event.preventDefault();
      const ids = Array.from(listElement.querySelectorAll(".task-card")).map(
        (c) => c.dataset.taskId
      );
      const currentIdx = ids.indexOf(card.dataset.taskId);
      if (currentIdx === -1) return;

      const swapIdx = event.key === "ArrowUp" ? currentIdx - 1 : currentIdx + 1;
      if (swapIdx < 0 || swapIdx >= ids.length) return;

      [ids[currentIdx], ids[swapIdx]] = [ids[swapIdx], ids[currentIdx]];
      onReorder(ids, card.dataset.taskId);
    });
  }

  global.TaskDragDrop = {
    initPendingDragDrop
  };
})(window);
