import os
import shutil
from PIL import Image

src = "static/originals"
dest = "static/compressed"
all_dest = [dest, "output/theme/compressed", "output/theme/originals"]

def remove_old():
    src_files = os.listdir(src)

    for dest in all_dest:
        for name in os.listdir(dest):
            if name not in src_files:
                print(f"❌ Deleting file: {name} from: {dest}")
                os.unlink(os.path.join(dest, name))


def compress_originals():
    originals = os.listdir(src)
    for original in originals:
        source_filename = os.path.join(src, original)
        dest_filename = os.path.join(dest, original)
        if source_filename.lower().endswith((".jpeg", ".jpg")):
            with Image.open(source_filename) as img:
                img.save(dest_filename, "JPEG", optimize=True, quality=70, progressive=True)
            print(f"✅ File compressed successfully: {dest_filename}")
        elif source_filename.lower().endswith((".txt")):
            shutil.copyfile(source_filename, dest_filename)
            print(f"✅ Copied over description: {dest_filename}")
        else:
            print(f"🤷‍♂ Ignored: {source_filename}")


if __name__ == "__main__":
    remove_old()
    compress_originals()
