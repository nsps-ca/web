const findElement = (selector, root = document) => root.querySelector(selector);
const findElements = (selector, root = document) => [...root.querySelectorAll(selector)];

async function findSizes(file) {
    const url = URL.createObjectURL(file);
    try {
        const image = new Image();
        image.src = url;
        await image.decode();
        return { width: image.width, height: image.height };
    } finally {
        URL.revokeObjectURL(url);
    }
}

function updateUploadButton(uploadForm) {
    const submitButton = findElement('button[type="submit"]', uploadForm);
    if (!submitButton) {
        return;
    }

    submitButton.disabled = findElements(".dnd-select", uploadForm).some((input) =>
        input.files[0] && findElement(".dnd-valid", input.closest(".upload-container")).value !== "true"
    );
}

async function handleFile(file, input) {
    const container = input.closest(".upload-container");
    const form = container.closest("form");
    const image = findElement(".card-img-top", container);
    const valid = findElement(".dnd-valid", container);
    const isCurrentFile = () => input.files[0] === file;

    const setStatus = (name, ok, text) => {
        let element = findElement(`.${name}-status`, container)
        element.textContent = `${ok ? "✅" : "⛔️"} ${text}`;
        if (ok) { element.classList.remove('image-error') }
        else { element.classList.add('image-error') }
    };
    const setField = (className, value) => {
        findElement(`.${className}`, container).value = value;
    };
    const resetForm = () => {
        image.src = image.dataset.bad;
        setField("dnd-height", "");
        setField("dnd-width", "");
        setField("dnd-size", 0);
        setField("dnd-type", "");
        valid.value = "false";
        findElement(".dnd-target", container).classList.remove("bg-primary-subtle");
        updateUploadButton(form);
    };

    valid.value = "false";
    updateUploadButton(form);

    try {
        const { width, height } = await findSizes(file);
        if (!isCurrentFile()) {
            return;
        }

        image.src = URL.createObjectURL(file);
        let good = true;

        if (width > 1400 || height > 1400) {
            good = false;
            setStatus("dimensions", false, "Larger than 1400 pixels width or height");
        } else {
            setStatus("dimensions", true, "Dimensions within 1400 pixels");
            setField("dnd-height", height);
            setField("dnd-width", width);
        }

        if (file.size > 2 * 1024 * 1024) {
            good = false;
            setStatus("size", false, "File size is larger than 2MB");
        } else {
            setStatus("size", true, "File size less than 2MB");
            setField("dnd-size", file.size);
        }

        if (file.type !== "image/jpeg") {
            good = false;
            setStatus("type", false, "File type is not JPEG");
        } else {
            setStatus("type", true, "File type is JPEG");
            setField("dnd-type", file.type);
        }

        if (!good) {
            resetForm();
            return;
        }

        valid.value = "true";
        updateUploadButton(form);
    } catch {
        if (!isCurrentFile()) {
            return;
        }
        setStatus("type", false, "Not an image file, must be JPEG");
        resetForm();
    }
}

window.addEventListener("load", () => {
    const uploadForm = findElement(".upload-container")?.closest("form");
    const modalTemplate = findElement("#upload-progress-modal-template");
    if (!uploadForm) {
        return;
    }
    if (modalTemplate instanceof HTMLTemplateElement) {
        const modalElement = modalTemplate.content.firstElementChild.cloneNode(true);
        document.body.append(modalElement);

        const uploadModal = new bootstrap.Modal(modalElement, {
            backdrop: "static",
            keyboard: false,
        });
        const summary = findElement(".upload-progress-summary", modalElement);
        const preview = findElement(".upload-progress-image", modalElement);
        const progress = findElement(".progress", modalElement);
        const bar = findElement(".progress-bar", modalElement);
        const closeButton = findElement('[data-bs-dismiss="modal"]', modalElement);
        const submitButton = findElement('button[type="submit"]', uploadForm);
        let retryFailed = null;
        let previewUrl = null;

        const setPreview = (file) => {
            if (previewUrl) {
                URL.revokeObjectURL(previewUrl);
            }
            previewUrl = file ? URL.createObjectURL(file) : null;
            preview.hidden = !previewUrl;
            if (previewUrl) {
                preview.src = previewUrl;
            } else {
                preview.removeAttribute("src");
            }
        };

        const setProgress = (percent, state) => {
            bar.classList.toggle("progress-bar-animated", state === "uploading");
            bar.classList.toggle("bg-success", state === "success");
            bar.classList.toggle("bg-danger", state === "error");
            bar.style.width = `${percent}%`;
            bar.textContent = percent > 0 && state !== "error" ? `${percent}%` : "";
            progress.setAttribute("aria-valuenow", String(percent));
        };

        modalElement.addEventListener("hidden.bs.modal", () => setPreview(null));

        closeButton.addEventListener("click", async (event) => {
            if (!retryFailed) {
                window.location.replace("/uploads/complete.html");
                return;
            }

            event.preventDefault();
            event.stopPropagation();
            closeButton.disabled = true;
            await retryFailed();
        });

        uploadForm.addEventListener("submit", async (event) => {
            event.preventDefault();

            const uploads = findElements(".dnd-select", uploadForm)
                .filter((input) => input.files[0])
                .map((input, index) => ({
                    file: input.files[0],
                    container: input.closest(".upload-container"),
                    index,
                }));
            if (uploads.length === 0) {
                alert("Please select at least one image to upload.");
                return;
            }

            setPreview(null);
            summary.textContent = "";
            setProgress(0, null);
            closeButton.disabled = true;
            uploadModal.show();

            const uploadFile = (file, container, onProgress) => new Promise((resolve, reject) => {
                const xhr = new XMLHttpRequest();
                const data = new FormData();
                xhr.open("POST", uploadForm.dataset.uploadUrl);
                xhr.upload.onprogress = (event) => {
                    if (event.lengthComputable) {
                        onProgress(Math.round((event.loaded / event.total) * 100));
                    }
                };
                xhr.onload = () => xhr.status >= 200 && xhr.status < 300
                    ? resolve()
                    : reject(new Error(xhr.responseText || `Upload failed (${xhr.status}).`));
                xhr.onerror = () => reject(new Error("Network or CORS error while uploading."));
                xhr.onabort = () => reject(new Error("Upload was cancelled."));

                data.append("image", file);
                for (const field of ["width", "height"]) {
                    data.append(field, findElement(`.dnd-${field}`, container).value);
                }
                for (const field of ["user", "email", "star", "destination"]) {
                    data.append(field, uploadForm.elements[field].value.trim());
                }
                for (const field of ["noai", "website", "social", "contests"]) {
                    data.append(field, String(findElement(`[name="${field}"]`, container).checked));
                }
                xhr.send(data);
            });

            const processUploads = async (pending, retrying = false) => {
                closeButton.disabled = true;
                if (submitButton) {
                    submitButton.disabled = true;
                }

                const failed = [];
                for (const { file, container, index } of pending) {
                    const action = retrying ? "Retrying" : "Uploading";
                    summary.textContent = `${action} image ${index + 1} of ${uploads.length}`;
                    setPreview(file);
                    setProgress(0, "uploading");

                    try {
                        await uploadFile(file, container, (percent) => setProgress(percent, "uploading"));
                        setProgress(100, "success");
                    } catch {
                        setProgress(100, "error");
                        failed.push({ file, container, index });
                    }
                }

                const uploaded = uploads.length - failed.length;
                summary.textContent = failed.length
                    ? `Finished: ${uploaded} uploaded, ${failed.length} failed.`
                    : `Finished: all ${uploaded} image${uploaded === 1 ? "" : "s"} uploaded.`;

                retryFailed = failed.length ? () => processUploads(failed, true) : null;
                closeButton.textContent = failed.length ? "Retry" : "Close";
                closeButton.classList.remove("btn-secondary", "btn-warning", "btn-success");
                closeButton.classList.add(failed.length ? "btn-warning" : "btn-success");
                if (failed.length) {
                    closeButton.removeAttribute("data-bs-dismiss");
                } else {
                    closeButton.setAttribute("data-bs-dismiss", "modal");
                }
                closeButton.disabled = false;
                if (submitButton) {
                    submitButton.disabled = false;
                }
            };

            await processUploads(uploads);
        });
    }

    findElements(".dnd-target").forEach((target) => {
        target.addEventListener("drop", (event) => {
            event.preventDefault();
            if (event.dataTransfer.items.length !== 1) {
                return;
            }
            const file = event.dataTransfer.items[0].getAsFile();
            if (!file) {
                return;
            }

            const input = findElement(".dnd-select", target.closest(".upload-container"));
            const transfer = new DataTransfer();
            transfer.items.add(file);
            input.files = transfer.files;
            input.dispatchEvent(new Event("change", { bubbles: true }));
        });

        target.addEventListener("dragover", (event) => {
            target.classList.add("bg-primary-subtle");
            event.preventDefault();
        });

        target.addEventListener("dragleave", () => target.classList.remove("bg-primary-subtle"));
    });

    findElements(".dnd-select-link").forEach((link) => {
        link.addEventListener("click", (event) => {
            event.preventDefault();
            findElement(".dnd-select", event.target.closest(".upload-container")).click();
        });
    });

    findElements(".dnd-select", uploadForm).forEach((input) => {
        input.addEventListener("change", () => {
            const container = input.closest(".upload-container");
            const file = input.files[0];
            findElement(".dnd-valid", container).value = "false";
            findElement('[name="title"]', container).required = Boolean(file);
            findElement('[name="noai"]', container).required = Boolean(file);
            updateUploadButton(uploadForm);
            if (file) {
                handleFile(file, input);
            }
        });
    });
});