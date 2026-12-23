cd /tmp/claude-0/s/617389588676/scratchpad
printf '%s\n' woman bundle staff jar plain raise raise2 moses stand | xargs -P 3 -I{} sh -c './bv/bin/python src/people.py {} > spr/{}.log 2>&1; tail -1 spr/{}.log'
