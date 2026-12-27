import os
from google.oauth2 import service_account
from googleapiclient.discovery import build
from googleapiclient.errors import HttpError
from googleapiclient.http import MediaFileUpload, MediaIoBaseDownload
import shutil
import io

GOOGLE_DRIVE_ID = "0APFCGxxz9dmJUk9PVA"
assert GOOGLE_DRIVE_ID

credentials = service_account.Credentials.from_service_account_file(
    "listing-service-account.json",
    scopes=["https://www.googleapis.com/auth/drive.readonly"],
)
drive = build("drive", "v3", credentials=credentials, cache_discovery=False)

LOCAL_IMAGES = "static/originals"
existing = os.listdir(LOCAL_IMAGES)


def list_remote():
    return (
        drive.files()
        .list(
            q=f"'{GOOGLE_DRIVE_ID}' in parents and trashed = false",
            orderBy="name_natural",
            fields="nextPageToken, files(id, name, description, mimeType, modifiedTime, size)",
            supportsAllDrives=True,
            includeItemsFromAllDrives=True,
        )
        .execute()
    )


def description_name(image_name):
    stem, _ = os.path.splitext(image_name)
    return f"{stem}.txt"


def write_description(file):
    path = os.path.join(LOCAL_IMAGES, description_name(file["name"]))
    with open(path, "w", encoding="utf-8") as f:
        f.write(file.get("description") or "")


def add(file):
    print(f"✅ Adding file: {file['name']}")
    res = drive.files().get_media(fileId=file["id"], supportsAllDrives=True)
    fh = io.BytesIO()

    downloader = MediaIoBaseDownload(fh, res, chunksize=204800)
    done = False
    while not done:
        status, done = downloader.next_chunk()

    fh.seek(0)

    with open(os.path.join(LOCAL_IMAGES, file["name"]), "wb") as f:
        shutil.copyfileobj(fh, f)

    write_description(file)
    return True


def delete(name):
    print(f"❌ Deleting file: {name}")
    os.unlink(os.path.join(LOCAL_IMAGES, name))


if __name__ == "__main__":
    remote = list_remote()
    remote_filenames = set([f["name"] for f in remote["files"]])

    for file in remote["files"]:
        if file["mimeType"] != "image/jpeg":
            print(f"⛔️ Ignoring {file['name']} not of mimeType: image/jpeg")
            continue

        remote_filenames.add(description_name(file["name"]))

        if file["name"] not in existing:
            add(file)
        else:
            write_description(file)
            print(f"👍 File already exists, nothing to do for: {file['name']}")

    for name in existing:
        if name not in remote_filenames:
            delete(name)
