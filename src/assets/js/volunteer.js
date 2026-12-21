(() => {
  const dialog = document.getElementById("volunteer-dialog");
  if (!dialog || typeof dialog.showModal !== "function") {
    return;
  }

  const form = dialog.querySelector("[data-volunteer-form]");
  const status = dialog.querySelector("[data-volunteer-status]");
  const submitButton = form.querySelector('[type="submit"]');
  const requiredGroups = Array.from(form.querySelectorAll("[data-required-group]")).map((fieldset) => ({
    name: fieldset.dataset.requiredGroup,
    error: fieldset.dataset.error,
    label: fieldset.querySelector("legend").textContent.trim(),
    inputs: Array.from(fieldset.querySelectorAll(`input[name="${fieldset.dataset.requiredGroup}"]`))
  }));
  const groupNames = requiredGroups.map((group) => group.name);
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

  requiredGroups.forEach((group) => {
    group.inputs.forEach((input) => {
      input.addEventListener("change", validateGroups);
    });
  });

  function validateGroups() {
    requiredGroups.forEach((group) => {
      const anyChecked = group.inputs.some((input) => input.checked);
      group.inputs[0].setCustomValidity(anyChecked ? "" : group.error);
    });
  }

  function setStatus(html, state) {
    status.innerHTML = html;
    status.dataset.state = state;
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    validateGroups();

    if (!form.reportValidity()) {
      return;
    }

    const data = new FormData(form);
    const payload = {};
    data.forEach((value, key) => {
      if (!groupNames.includes(key)) {
        payload[key] = value;
      }
    });
    requiredGroups.forEach((group) => {
      payload[group.label] = data.getAll(group.name).join(", ");
    });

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
