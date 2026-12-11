from pelican.generators import ArticlesGenerator
from pelican.generators import Generator
from pelican import signals

import datetime

today = datetime.datetime.today() - datetime.timedelta(days=2)
counter = 0
MAX_NUMBER_EVENTS = 3

def sorted_get_files(self, *args, **kwargs):
    # Ensure that the files are sorted by filename, so that when the hiding happens, it's 
    # hiding files in the future consistently.
    files = Generator.get_files(self, *args, **kwargs)
    global counter
    counter = 0 
    return sorted(files)

def generator(klass):
    klass.__class__.get_files = sorted_get_files

def event_parse(context, metadata):
    if metadata.get("template") != "event":
        return

    if metadata["template"] == "event":
        if metadata["date"] < today:
            metadata["status"] = "hidden"
            print(f"👆 Event is in the past, hiding: {metadata['title']}")

        if metadata["date"] > today:
            global counter
            counter += 1
            if counter > MAX_NUMBER_EVENTS:
                metadata["status"] = "hidden"
                print(f"👇 Event is in the future, hiding more than {MAX_NUMBER_EVENTS} events: {metadata['title']}")
            else:
                print(f"✅ Showing event: {metadata['title']}")

def register():
    signals.article_generator_context.connect(event_parse)
    signals.article_generator_init.connect(generator)