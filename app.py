from flask import Flask, render_template, request, jsonify
from automata.fa.dfa import DFA
import json

app = Flask(__name__)

# Helper function to ensure the JSON has all required keys
def validate_dfa_payload(data):
    required_keys = ["states", "input_symbols", "transitions", "initial_state", "final_states"]
    missing = [key for key in required_keys if key not in data]
    if missing:
        raise ValueError(f"Missing required DFA keys: {', '.join(missing)}")

@app.route("/")
def home():
    return render_template("index.html")

@app.route("/parse", methods=["POST"])
def parse_input():
    data = request.get_json()
    input_text = data.get("input", "").strip()

    if not input_text:
        return jsonify({"error": "Automaton input is empty."}), 400

    try:
        automata_data = json.loads(input_text)
        validate_dfa_payload(automata_data)
        
        dfa = DFA(
            states=set(automata_data["states"]),
            input_symbols=set(automata_data["input_symbols"]),
            transitions=automata_data["transitions"],
            initial_state=automata_data["initial_state"],
            final_states=set(automata_data["final_states"]),
        )

        elements = generate_cytoscape_elements(dfa)
        return jsonify({"elements": elements, "automata": automata_data})

    except json.JSONDecodeError:
        return jsonify({"error": "Invalid JSON format. Please check your syntax."}), 400
    except Exception as e:
        return jsonify({"error": f"Invalid DFA definition: {str(e)}"}), 400

@app.route("/simulate", methods=["POST"])
def simulate_string():
    data = request.get_json()
    automata = data.get("automata")
    
    # We don't use "if not test_string" here because an empty string ("") 
    # is a valid input in automata theory (epsilon).
    test_string = data.get("testString", "") 

    if not automata:
        return jsonify({"error": "Missing automata definition. Generate the graph first."}), 400

    try:
        validate_dfa_payload(automata)
        dfa = DFA(
            states=set(automata["states"]),
            input_symbols=set(automata["input_symbols"]),
            transitions=automata["transitions"],
            initial_state=automata["initial_state"],
            final_states=set(automata["final_states"]),
        )

        steps = []
        current_state = dfa.initial_state
        
        if not test_string:
            steps.append(f"Input is empty string (ε). Starting at initial state: {current_state}")
        else:
            steps.append(f"Starting at initial state: {current_state}")
            for symbol in test_string:
                if symbol not in dfa.input_symbols:
                    steps.append(f"Rejected: Invalid symbol '{symbol}' is not in the alphabet.")
                    return jsonify({"accepted": False, "steps": steps})
                
                next_state = dfa.transitions[current_state][symbol]
                steps.append(f"Read '{symbol}': {current_state} ➔ {next_state}")
                current_state = next_state

        accepted = current_state in dfa.final_states
        
        if accepted:
            steps.append(f"Accepted: Ended in final state '{current_state}'.")
        else:
            steps.append(f"Rejected: Ended in non-final state '{current_state}'.")
            
        return jsonify({"accepted": accepted, "steps": steps})

    except Exception as e:
        return jsonify({"error": f"Simulation error: {str(e)}"}), 400

def generate_cytoscape_elements(dfa):
    nodes = [{"data": {"id": state, "label": state}} for state in dfa.states]
    
    # Group edges by source and target to avoid Cytoscape duplicate ID errors
    edge_map = {}
    for state, transitions in dfa.transitions.items():
        for symbol, target in transitions.items():
            edge_key = f"{state}->{target}"
            if edge_key not in edge_map:
                edge_map[edge_key] = {"source": state, "target": target, "symbols": []}
            edge_map[edge_key]["symbols"].append(symbol)
            
    edges = []
    for key, data in edge_map.items():
        # Combine multiple symbols into a single comma-separated label (e.g. "0, 1")
        label = ", ".join(sorted(data["symbols"]))
        edges.append({
            "data": {
                "id": key, 
                "source": data["source"], 
                "target": data["target"], 
                "label": label
            }
        })
        
    return nodes + edges

if __name__ == "__main__":
    app.run(debug=True)