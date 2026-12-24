function findSizes(imgFile) {
    const newImage = new Image();
    console.log(`💡 Finding sizes for file: ${formatBytes(imgFile.size)}`);
    return new Promise((resolve, reject) => {
        newImage.src = URL.createObjectURL(imgFile);
        newImage.decode().then(() => {
            resolve({
                'width': newImage.width,
                'height': newImage.height
            });
        }).catch((error) => {
            console.error(`💔 Error finding sizes for file: ${formatBytes(imgFile.size)}. Error: ${error}`);
            reject(error);
        });
    })
};

function formatBytes(bytes, decimals = 2) {
    if (!+bytes) return '0 Bytes'
    const k = 1000
    const dm = decimals < 0 ? 0 : decimals
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB', 'PB', 'EB', 'ZB', 'YB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`
}

function getUploadContainer(current) {
    for (let x = 0; x < 10; x++) {
        current = current.parentElement;
        if (current.classList.contains("upload-container")) {
            upload_container = current;
            break;
        }
    }
    return upload_container;
}

function getClosest(className, upload_container) {
    return upload_container.getElementsByClassName(className)[0];
}

function updateUploadButton(uploadForm) {
    const submitButton = uploadForm.querySelector('button[type="submit"]');
    if (!submitButton) {
        return;
    }

    submitButton.disabled = Array.from(uploadForm.querySelectorAll(".dnd-select")).some((input) => {
        if (!input.files[0]) {
            return false;
        }
        return input.closest(".upload-container").querySelector(".dnd-valid").value !== "true";
    });
}

function handleFile(file, element) {
    let resetImg = document.querySelector(".card-img-top").src;
    let upload_container = getUploadContainer(element);
    const input = upload_container.querySelector(".dnd-select");
    const isCurrentFile = () => input.files[0] === file;

    const elements = {
        "card-img-top": getClosest("card-img-top", upload_container),
        "dnd-height": getClosest("dnd-height", upload_container),
        "dnd-width": getClosest("dnd-width", upload_container),
        "dnd-size": getClosest("dnd-size", upload_container),
        "dnd-type": getClosest("dnd-type", upload_container),
        "dnd-valid": getClosest("dnd-valid", upload_container),
        "size-status": getClosest("size-status", upload_container),
        "type-status": getClosest("type-status", upload_container),
        "dimensions-status": getClosest("dimensions-status", upload_container),
        "dnd-target": getClosest("dnd-target", upload_container),
    }

    function resetForm() {
        elements["card-img-top"].src = elements["card-img-top"].getAttribute("data-bad");
        elements["dnd-height"].value = "";
        elements["dnd-width"].value = "";
        elements["dnd-size"].value = 0;
        elements["dnd-type"].value = "";
        elements["dnd-valid"].value = "false";
        elements["dnd-target"].classList.remove("bg-primary-subtle");
        updateUploadButton(upload_container.closest("form"));
    }

    elements["dnd-valid"].value = "false";
    updateUploadButton(upload_container.closest("form"));

    findSizes(file).then((sizes) => {
        if (!isCurrentFile()) {
            return;
        }
        elements["card-img-top"].src = URL.createObjectURL(file);

        let good = true;
        if (sizes.width > 1400 || sizes.height > 1400) {
            good = false;
            elements["dimensions-status"].innerText = `💔 Max 1400 pixels width or height`;
        } else {
            elements["dimensions-status"].innerText = `✅ Dimensions within 1400 pixels`;
            elements["dnd-height"].value = sizes.height;
            elements["dnd-width"].value = sizes.width
        }

        if (file.size > 2 * 1024 * 1024) {
            good = false;
            elements["size-status"].innerText = `💔 File size is larger than 2MB`;
        } else {
            elements["size-status"].innerText = `✅ File size less than 2MB`;
            elements["dnd-size"].value = file.size;
        }

        if (file.type !== "image/jpeg") {
            good = false;
            elements["type-status"].innerText = `💔 File type is not JPEG`;
        } else {
            elements["type-status"].innerText = `✅ File type is JPEG`;
            elements["dnd-type"].value = file.type;
        }

        if (!good) {
            resetForm();
            return;
        }
        elements["dnd-valid"].value = "true";
        updateUploadButton(upload_container.closest("form"));
    }).catch((error) => {
        if (!isCurrentFile()) {
            return;
        }
        elements["type-status"].innerText = `💔 Not an image file.`;
        resetForm();
    })
};

window.addEventListener("load", () => {
    const uploadForm = document.querySelector(".upload-container")?.closest("form");
    const modalTemplate = document.getElementById("upload-progress-modal-template");
    if (uploadForm && modalTemplate instanceof HTMLTemplateElement) {
        const modalElement = modalTemplate.content.firstElementChild.cloneNode(true);
        document.body.append(modalElement);

        const uploadModal = new bootstrap.Modal(modalElement, {
            backdrop: "static",
            keyboard: false,
        });
        const progressSummary = modalElement.querySelector(".upload-progress-summary");
        const progressList = modalElement.querySelector(".upload-progress-list");
        const closeButton = modalElement.querySelector('[data-bs-dismiss="modal"]');
        let retryFailedUploads = null;
        closeButton.addEventListener("click", async (event) => {
            if (!retryFailedUploads) {
                window.location.replace("/uploads/complete.html");
                return;
            }

            event.preventDefault();
            event.stopPropagation();
            closeButton.disabled = true;
            await retryFailedUploads();
        });

        uploadForm.addEventListener("submit", async (event) => {
            event.preventDefault();

            const uploads = Array.from(uploadForm.querySelectorAll(".dnd-select"))
                .map((input) => ({
                    container: input.closest(".upload-container"),
                    file: input.files[0],
                }))
                .filter((upload) => upload.file);
            if (uploads.length === 0) {
                alert("Please select at least one image to upload.");
                return;
            }

            const submitButton = uploadForm.querySelector('button[type="submit"]');
            if (submitButton) {
                submitButton.disabled = true;
            }

            const user = uploadForm.querySelector('[name="user"]').value.trim();
            const email = uploadForm.querySelector('[name="email"]').value.trim();
            const star = uploadForm.querySelector('[name="star"]:checked').value;
            const destination = uploadForm.querySelector('[name="destination"]').value;

            progressList.replaceChildren();
            const uploadRows = uploads.map(({ file, container }, index) => {
                const row = document.createElement("div");
                row.className = "mb-3";

                const heading = document.createElement("div");
                heading.className = "d-flex justify-content-between mb-1";

                const imageLabel = document.createElement("span");
                imageLabel.className = "text-truncate me-2";
                imageLabel.textContent = `Image ${index + 1}`;

                const status = document.createElement("span");
                status.className = "small text-nowrap";
                status.textContent = "Waiting";
                heading.append(imageLabel, status);

                const progress = document.createElement("div");
                progress.className = "progress";
                progress.setAttribute("role", "progressbar");

                const bar = document.createElement("div");
                bar.className = "progress-bar";
                bar.style.width = "0%";
                progress.append(bar);
                row.append(heading, progress);
                progressList.append(row);

                return { file, container, index, bar, status };
            });

            closeButton.disabled = true;
            uploadModal.show();

            const uploadFile = (file, container, onProgress) => new Promise((resolve, reject) => {
                const xhr = new XMLHttpRequest();
                xhr.open("POST", uploadForm.dataset.uploadUrl);
                xhr.upload.addEventListener("progress", onProgress);
                xhr.addEventListener("load", () => {
                    if (xhr.status >= 200 && xhr.status < 300) {
                        resolve();
                    } else {
                        reject(new Error(xhr.responseText || `Upload failed (${xhr.status}).`));
                    }
                });
                xhr.addEventListener("error", () => {
                    reject(new Error("Network or CORS error while uploading."));
                });
                xhr.addEventListener("abort", () => {
                    reject(new Error("Upload was cancelled."));
                });

                const formData = new FormData();
                formData.append("image", file);
                formData.append("width", container.querySelector(".dnd-width").value);
                formData.append("height", container.querySelector(".dnd-height").value);
                formData.append("user", user);
                formData.append("email", email);
                formData.append("star", star);
                formData.append("destination", destination);
                for (const field of ["noai", "website", "social", "contests"]) {
                    const checked = container.querySelector(`[name="${field}"]`).checked;
                    formData.append(field, String(checked));
                }
                xhr.send(formData);
            });

            let failedUploads = [];
            const processUploads = async (pendingUploads, retrying = false) => {
                closeButton.disabled = true;
                if (submitButton) {
                    submitButton.disabled = true;
                }

                failedUploads = [];
                for (const upload of pendingUploads) {
                    const { file, container, index, bar, status } = upload;
                    const action = retrying ? "Retrying" : "Uploading";
                    progressSummary.textContent = `${action} image ${index + 1} of ${uploads.length}`;
                    status.textContent = action;
                    bar.classList.remove("bg-success", "bg-danger");
                    bar.classList.add("progress-bar-animated");
                    bar.style.width = "100%";
                    bar.textContent = "";

                    try {
                        await uploadFile(file, container, (progressEvent) => {
                            if (!progressEvent.lengthComputable) {
                                return;
                            }
                            const percent = Math.round((progressEvent.loaded / progressEvent.total) * 100);
                            bar.style.width = `${percent}%`;
                            bar.textContent = `${percent}%`;
                            bar.setAttribute("aria-valuenow", String(percent));
                        });
                        status.textContent = "Uploaded";
                        bar.classList.remove("progress-bar-animated");
                        bar.classList.add("bg-success");
                        bar.style.width = "100%";
                        bar.textContent = "100%";
                        bar.setAttribute("aria-valuenow", "100");
                    } catch (error) {
                        const message = error instanceof Error ? error.message : String(error);
                        status.textContent = `Failed: ${message}`;
                        bar.classList.remove("progress-bar-animated");
                        bar.classList.add("bg-danger");
                        failedUploads.push(upload);
                    }
                }

                const uploaded = uploads.length - failedUploads.length;
                progressSummary.textContent = failedUploads.length
                    ? `Finished: ${uploaded} uploaded, ${failedUploads.length} failed.`
                    : `Finished: all ${uploaded} image${uploaded === 1 ? "" : "s"} uploaded.`;

                if (failedUploads.length) {
                    retryFailedUploads = () => processUploads(failedUploads, true);
                    closeButton.textContent = "Retry";
                    closeButton.classList.remove("btn-secondary", "btn-success");
                    closeButton.classList.add("btn-warning");
                    closeButton.removeAttribute("data-bs-dismiss");
                } else {
                    retryFailedUploads = null;
                    closeButton.textContent = "Close";
                    closeButton.classList.remove("btn-secondary", "btn-warning");
                    closeButton.classList.add("btn-success");
                    closeButton.setAttribute("data-bs-dismiss", "modal");
                }

                closeButton.disabled = false;
                if (submitButton) {
                    submitButton.disabled = false;
                }
            };

            await processUploads(uploadRows);
        });
    }

    const dnd = document.querySelectorAll(".dnd-target");
    for (let element of dnd) {
        element.addEventListener("drop", async(event) => {
            event.preventDefault();

            if (event.dataTransfer.items.length !== 1) {
                return;
            }
            const file = event.dataTransfer.items[0].getAsFile();
            if (!file) {
                return;
            }

            const input = element.closest(".upload-container").querySelector(".dnd-select");
            const transfer = new DataTransfer();
            transfer.items.add(file);
            input.files = transfer.files;
            input.dispatchEvent(new Event("change", { bubbles: true }));
        })

        element.addEventListener("dragover", async(event) => {
            element.classList.add("bg-primary-subtle");
            event.preventDefault();
        });

        element.addEventListener("dragleave", async(event) => {
            element.classList.remove("bg-primary-subtle");
        });
    }

    const dndLinks = document.querySelectorAll(".dnd-select-link");

    dndLinks.forEach((link) => {
        link.addEventListener("click", (event) => {
            event.preventDefault();
            let upload_container = getUploadContainer(event.target);
            getClosest("dnd-select", upload_container).click();
        });
    });

    const dndSelect = document.querySelectorAll(".dnd-select");

    dndSelect.forEach((input) => {
        input.addEventListener("change", (event) => {
            event.preventDefault();
            const file = event.target.files[0];
            const uploadContainer = input.closest(".upload-container");
            uploadContainer.querySelector(".dnd-valid").value = "false";
            uploadContainer.querySelector('[name="title"]').required = Boolean(file);
            uploadContainer.querySelector('[name="noai"]').required = Boolean(file);
            updateUploadButton(uploadForm);
            if (file) {
                handleFile(file, event.target);
            }
        })
    })
});