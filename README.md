# DFA Nexus

A web app to draw and test deterministic finite automata.

- Define a DFA as JSON (states, alphabet, transitions, start and accepting states)
- See it as an interactive graph you can drag and zoom
- Run a string through it and follow each step to accept or reject

## Built with

Python, Flask and [automata-lib](https://pypi.org/project/automata-lib/), with a JavaScript front end.

## Run it

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python app.py
```

Then open http://127.0.0.1:5000. Choose **Load example** to try it.
