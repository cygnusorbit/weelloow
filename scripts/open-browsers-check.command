#!/bin/bash
# One-off: open the front page, pricing and portfolio in Safari and Firefox for a visual check.
for u in http://localhost:8860/ http://localhost:8860/pricing/; do
  open -a Safari "$u"
  open -a Firefox "$u"
done
