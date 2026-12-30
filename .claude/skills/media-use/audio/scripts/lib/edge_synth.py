# edge_synth.py <text_file> <voice> <speed_float> <out.mp3> — edge-tts helper for tts.mjs (provider "edge").
import asyncio, sys
import edge_tts

text = open(sys.argv[1], encoding="utf-8").read()
pct = round((float(sys.argv[3]) - 1) * 100)
rate = ("+" if pct >= 0 else "") + str(pct) + "%"
asyncio.run(edge_tts.Communicate(text, sys.argv[2], rate=rate).save(sys.argv[4]))
