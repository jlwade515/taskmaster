# Gathers the task start times found in YouTube episode chapters (and transcripts) into data/videos/starts.json.
import json, glob, sys
src = sys.argv[1] if len(sys.argv) > 1 else '/home/claude/yt'
starts = {}
rows = []
for f in sorted(glob.glob(f'{src}/cbout_*.jsonl')) + sorted(glob.glob(f'{src}/qout_*.jsonl')) + sorted(glob.glob(f'{src}/uout*.jsonl')) + sorted(glob.glob(f'{src}/nrout_*.jsonl')) + sorted(glob.glob(f'{src}/trout_*.jsonl')):
    for l in open(f):
        if l.strip(): rows.append(json.loads(l))
rows += json.load(open(f'{src}/good.json'))
for r in rows:
    for tid, secs in (r.get('matches') or {}).items():
        if isinstance(secs, (int, float)) and secs >= 0: starts[tid] = [r['video'], int(secs)]
        elif secs == -1: starts.pop(tid, None)  # a correction that removes a bad time
json.dump(dict(sorted(starts.items(), key=lambda x: int(x[0]))), open('data/videos/starts.json', 'w'), indent=0)
print(len(starts), 'task start times')
