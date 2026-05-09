document.addEventListener("DOMContentLoaded", function () {
  const generateButton = document.getElementById("generateButton");
  const loadExampleButton = document.getElementById("loadExampleButton");
  const simulateButton = document.getElementById("simulateButton");
  const automataInput = document.getElementById("automataInput");
  const stringInput = document.getElementById("stringInput");
  const cyContainer = document.getElementById("cy");
  const errorDisplay = document.getElementById("error");
  const simulationSteps = document.getElementById("simulationSteps");

  const exampleAutomata = {
    states: ["q0", "q1"],
    input_symbols: ["0", "1"],
    initial_state: "q0",
    final_states: ["q1"],
    transitions: {
      q0: { "0": "q0", "1": "q1" },
      q1: { "0": "q0", "1": "q1" }
    }
  };

  let cy = null;
  let currentAutomata = null;

  function showError(message) {
    errorDisplay.textContent = message || "";
    errorDisplay.style.display = message ? "block" : "none";
  }

  function setBusy(button, busy, label) {
    if (!button) return;
    if (busy) {
      button.dataset.defaultLabel = button.textContent;
      button.textContent = label;
      button.disabled = true;
      button.classList.add("is-loading");
      return;
    }

    button.textContent = button.dataset.defaultLabel || button.textContent;
    button.disabled = false;
    button.classList.remove("is-loading");
  }

  function setReadyState(isReady) {
    simulateButton.disabled = !isReady;
  }

  function renderGraph(elements) {
    cyContainer.classList.add("has-graph");
    cyContainer.innerHTML = "";

    cy = cytoscape({
      container: cyContainer,
      elements,
      minZoom: 0.5,
      maxZoom: 2.5,
      style: [
        {
          selector: "node",
          style: {
            "background-color": "#4b7bec",
            label: "data(label)",
            width: 48,
            height: 48,
            "font-size": 14,
            "font-weight": 600,
            "text-valign": "center",
            "text-halign": "center",
            color: "#ffffff",
            "text-outline-width": 2,
            "text-outline-color": "#12162b",
            borderWidth: 2,
            "border-color": "rgba(255,255,255,0.55)"
          }
        },
        {
          selector: "node.accepting",
          style: {
            "background-color": "#32d583",
            color: "#07130d",
            "text-outline-color": "#dff7ea",
            "border-color": "#dff7ea"
          }
        },
        {
          selector: "node.selected",
          style: {
            "border-width": 4,
            "border-color": "#7ee7ff",
            "overlay-color": "#7ee7ff",
            "overlay-padding": 6,
            "overlay-opacity": 0.12
          }
        },
        {
          selector: "node.active",
          style: {
            "background-color": "#ffd166",
            "border-color": "#ffd166",
            "border-width": 4,
            "transition-property": "background-color, border-color",
            "transition-duration": "200ms"
          }
        },
        {
          selector: "edge",
          style: {
            "line-color": "rgba(255,255,255,0.45)",
            width: 2.5,
            "target-arrow-shape": "triangle",
            "target-arrow-color": "rgba(255,255,255,0.65)",
            label: "data(label)",
            "font-size": 12,
            color: "#f5f7ff",
            "text-rotation": "autorotate",
            "text-background-color": "#11162a",
            "text-background-opacity": 0.8,
            "text-background-padding": 4,
            "text-background-shape": "roundrectangle",
            "curve-style": "bezier",
            "control-point-step-size": 42,
            "loop-direction": "0deg",
            "loop-sweep": "-80deg"
          }
        }
      ],
      layout: {
        name: "breadthfirst",
        directed: true,
        padding: 30,
        spacingFactor: 1.15,
        animate: true,
        animationDuration: 300
      },
      zoomingEnabled: true,
      userPanningEnabled: true,
      boxSelectionEnabled: false,
      autolock: false
    });

    cy.on("tap", "node", (event) => {
      cy.nodes().removeClass("selected");
      const node = event.target;
      node.addClass("selected");

      const stateName = node.id();
      const isFinal = currentAutomata?.final_states?.includes(stateName);
      const transitions = currentAutomata?.transitions?.[stateName] || {};
      const transitionList = Object.keys(transitions).length
        ? Object.entries(transitions)
            .map(([symbol, target]) => `${symbol} → ${target}`)
            .join(" | ")
        : "No outgoing transitions";

      simulationSteps.innerHTML = `
        <p><strong>Selected state:</strong> ${stateName}</p>
        <p><strong>Type:</strong> ${isFinal ? "Accepting" : "Normal"}</p>
        <p><strong>Transitions:</strong> ${transitionList}</p>
      `;
    });

    cy.ready(() => cy.fit(undefined, 48));
  }

  function renderSimulationResult(accepted, steps) {
    const lines = steps.map((step, index) => `<p>Step ${index + 1}: <code>${step}</code></p>`).join("");
    const statusClass = accepted ? "status-accepted" : "status-rejected";
    const statusText = accepted ? "Accepted" : "Rejected";

    simulationSteps.innerHTML = `
      <div class="result-stack">
        ${lines}
        <strong class="${statusClass}">Result: ${statusText}</strong>
      </div>
    `;
  }

  async function generateGraph() {
    const input = automataInput.value.trim();
    showError("");

    if (!input) {
      showError("Please provide automata JSON input.");
      return;
    }

    try {
      JSON.parse(input);
    } catch {
      showError("Invalid JSON. Check quotes, commas, and brackets.");
      return;
    }

    setBusy(generateButton, true, "Generating...");

    try {
      const response = await fetch("/parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input })
      });
      const data = await response.json();

      if (data.error) {
        showError(data.error);
        setReadyState(false);
        return;
      }

      const elements = data.elements.map((element) => {
        if (element.data?.label && data.automata.final_states.includes(element.data.label)) {
          element.classes = "accepting";
        }
        return element;
      });

      currentAutomata = data.automata;
      renderGraph(elements);
      simulationSteps.textContent = "Graph generated. Click a node for details or simulate a string below.";
      setReadyState(true);
    } catch {
      showError("Failed to communicate with the server. Ensure the backend is running.");
      setReadyState(false);
    } finally {
      setBusy(generateButton, false);
    }
  }

  async function simulateString() {
    const testString = stringInput.value.trim();
    showError("");

    if (!currentAutomata) {
      showError("Generate an automaton first.");
      return;
    }

    setBusy(simulateButton, true, "Running...");

    try {
      const response = await fetch("/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ automata: currentAutomata, testString })
      });
      const data = await response.json();

      if (data.error) {
        showError(data.error);
        simulationSteps.textContent = "Simulation failed due to an error.";
        return;
      }

      renderSimulationResult(data.accepted, data.steps);
      // animate the path if possible
      try {
        await animateSimulation(data.steps);
      } catch (e) {
        // animation failures shouldn't block the UI
        console.debug('Animation error', e);
      }
    } catch {
      showError("Simulation failed due to a network error.");
    } finally {
      setBusy(simulateButton, false);
    }

      function sleep(ms) {
        return new Promise((res) => setTimeout(res, ms));
      }

      async function animateSimulation(steps) {
        if (!cy || !Array.isArray(steps)) return;
        // normalize arrows to a simple '->' for parsing
        const arrowRegex = /([\w-]+)\s*[→➔>-]+\s*([\w-]+)/u;
        cy.nodes().removeClass('active');

        for (let i = 0; i < steps.length; i++) {
          const step = steps[i];
          // show current step in the simulation box as highlighted
          simulationSteps.innerHTML = `<p><strong>Step ${i + 1}:</strong> <code>${step}</code></p>`;

          // try to find a state in the text like "initial state: q0" or arrows
          const initMatch = step.match(/initial state:\s*([\w-]+)/i);
          if (initMatch) {
            const id = initMatch[1];
            const node = cy.$(`#${id}`);
            if (node.nonempty()) {
              node.addClass('active');
              await sleep(700);
              node.removeClass('active');
            }
            continue;
          }

          const arrowMatch = step.match(arrowRegex);
          if (arrowMatch) {
            const target = arrowMatch[2];
            const node = cy.$(`#${target}`);
            if (node.nonempty()) {
              node.addClass('active');
              await sleep(500);
              node.removeClass('active');
            }
          }

          // small pause between steps
          await sleep(120);
        }

        // restore full result view after animation
        // no-op here; renderSimulationResult already displayed final result
      }
  }

  generateButton.addEventListener("click", generateGraph);
  simulateButton.addEventListener("click", simulateString);

  loadExampleButton?.addEventListener("click", () => {
    automataInput.value = JSON.stringify(exampleAutomata, null, 2);
    automataInput.focus();
    automataInput.setSelectionRange(automataInput.value.length, automataInput.value.length);
    showError("");
    simulationSteps.textContent = "Example loaded. Generate the graph to begin.";
  });

  automataInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      generateGraph();
    }
  });

  stringInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      simulateString();
    }
  });

  setReadyState(false);
});