"""동물 메시와 뼈 가중치를 미리 만든다: python scripts/prep.py 이름..."""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from preview import load; import weights
for n in sys.argv[1:]: load(n); weights.get(n)
