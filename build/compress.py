import os
from PIL import Image

src = "static/originals"
dest = "static/compressed"


def remove_old():
    src_files = os.listdir(src)
    dest_files = os.listdir(dest)

    for name in dest_files:
        if name not in src_files:
            print(f"❌ Deleting file: {name}")
            os.unlink(os.path.join(dest, name))


def compress_originals():
    originals = os.listdir(src)
    for original in originals:
        filename = os.path.join(src, original)
        full = os.path.join(dest, original)
        with Image.open(filename) as img:
            img.save(full, "JPEG", optimize=True, quality=70, progressive=True)
        print(f"✅ File compressed successfully: {filename}")


if __name__ == "__main__":
    remove_old()
    compress_originals()
