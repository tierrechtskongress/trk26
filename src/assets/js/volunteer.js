(() => {
  const dialog = document.getElementById("volunteer-dialog");
  if (!dialog || typeof dialog.showModal !== "function") {
    return;
  }

  const form = dialog.querySelector("[data-volunteer-form]");
  const status = dialog.querySelector("[data-volunteer-status]");
  const submitButton = form.querySelector('[type="submit"]');
  const taskInputs = Array.from(form.querySelectorAll('input[name="tasks"]'));
  const successText = dialog.querySelector("[data-volunteer-success]").innerHTML;
  const errorText = dialog.querySelector("[data-volunteer-error]").innerHTML;
  let lastTrigger = null;

  document.querySelectorAll("[data-volunteer-open]").forEach((button) => {
    button.hidden = false;
    button.addEventListener("click", () => {
      lastTrigger = button;
      form.hidden = false;
      setStatus("", "");
      dialog.showModal();
      form.querySelector("#volunteer-name").focus();
    });
  });

  dialog.querySelectorAll("[data-volunteer-close]").forEach((button) => {
    button.addEventListener("click", () => dialog.close());
  });

  dialog.addEventListener("close", () => {
    if (lastTrigger) {
      lastTrigger.focus();
    }
  });

  taskInputs.forEach((input) => {
    input.addEventListener("change", validateTasks);
  });

  function validateTasks() {
    const anyChecked = taskInputs.some((input) => input.checked);
    taskInputs[0].setCustomValidity(anyChecked ? "" : form.dataset.tasksError);
    return anyChecked;
  }

  function setStatus(html, state) {
    status.innerHTML = html;
    status.dataset.state = state;
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    validateTasks();

    if (!form.reportValidity()) {
      return;
    }

    const data = new FormData(form);
    const payload = {};
    data.forEach((value, key) => {
      if (key !== "tasks") {
        payload[key] = value;
      }
    });
    payload.tasks = data.getAll("tasks").join(", ");

    submitButton.disabled = true;
    setStatus(form.dataset.sending, "pending");

    try {
      if (payload.botcheck) {
        throw new Error("spam");
      }

      const response = await fetch(form.action, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(payload)
      });
      const result = await response.json().catch(() => ({}));

      if (!response.ok || !result.success) {
        throw new Error("send failed");
      }

      form.reset();
      form.hidden = true;
      setStatus(successText, "success");
      status.focus();
    } catch (error) {
      setStatus(errorText, "error");
      status.focus();
    } finally {
      submitButton.disabled = false;
    }
  });
})();
