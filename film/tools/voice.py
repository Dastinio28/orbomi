# A free voice-over with the time of every word.   pip install edge-tts
#   python film/tools/voice.py script.txt out/voice [--voice en-US-AndrewMultilingualNeural] [--rate=-4%]
# The service is sometimes busy: run the same command again, it goes on where it stopped. One script at a time.
# One paragraph = one take: out/voice/01.mp3, 01.json (word, start, length in seconds), 02.mp3 ... and all.json with the lengths.
import argparse, asyncio, json, os, re
import edge_tts

async def take(text, a, base):
    key = [text, a.voice, a.rate]                                  # started again: the takes already made are kept
    if os.path.exists(base + ".json") and os.path.exists(base + ".mp3"):
        old = json.load(open(base + ".json", encoding="utf-8"))
        if old.get("key") == key: return old["words"]
    for n in range(8):                                             # the service sometimes refuses a request
        try:
            words, c = [], edge_tts.Communicate(text, a.voice, rate=a.rate, boundary="WordBoundary")
            with open(base + ".mp3", "wb") as f:
                async for x in c.stream():
                    if x["type"] == "audio": f.write(x["data"])
                    elif x["type"] == "WordBoundary": words.append({"w": x["text"], "t": round(x["offset"] / 1e7, 3), "d": round(x["duration"] / 1e7, 3)})
            json.dump({"key": key, "words": words}, open(base + ".json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
            return words
        except edge_tts.exceptions.NoAudioReceived:
            if n == 7: raise
            await asyncio.sleep(3 + 3 * n)

async def main():
    p = argparse.ArgumentParser(); p.add_argument("script"); p.add_argument("out"); p.add_argument("--voice", default="en-US-AndrewMultilingualNeural"); p.add_argument("--rate", default="-4%"); a = p.parse_args()
    os.makedirs(a.out, exist_ok=True); total, rows = 0, []
    parts = [" ".join(x.split()) for x in re.split(r"\n\s*\n", open(a.script, encoding="utf-8").read()) if x.strip()]
    for i, t in enumerate(parts, 1):
        w = await take(t, a, os.path.join(a.out, "%02d" % i)); end = w[-1]["t"] + w[-1]["d"] if w else 0
        total += end; rows.append({"n": i, "seconds": round(end, 2), "text": t}); print("%02d  %5.1f s  %s" % (i, end, t[:70]))
    json.dump(rows, open(os.path.join(a.out, "all.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1); print("spoken: %.1f s, without the pauses between takes" % total)
asyncio.run(main())
