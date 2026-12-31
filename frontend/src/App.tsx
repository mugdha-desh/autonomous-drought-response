import { useEffect, useState } from "react";

import {
  Droplets, RefreshCw, ArrowUpRight, AlertTriangle,
  Truck, ShieldCheck, Activity, Menu, X, ChevronRight,
  MapPin, BarChart3, LayoutDashboard, Zap, BrainCircuit,
  Database, Clock, Send, CircleCheck, CircleDashed,
  Settings2, Save, RotateCcw
} from "lucide-react";

import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis,
  CartesianGrid, Tooltip, Cell, PieChart, Pie
} from "recharts";

import "./App.css";
import "./scenario.css";
import "./fleet.css";

const API = "http://127.0.0.1:8000";

type Page =
  | "overview"
  | "settlements"
  | "allocation"
  | "crisis"
  | "copilot"
  | "approval";

type Village = {
  id: string;
  name: string;
  population: number;
  available_water: number;
  required_water: number;
  shortage: number;
  shortage_percentage: number;
  distance_km: number;
  priority: number;
  status: string;
};

type ScarcityData = {
  total_villages: number;
  critical_villages: number;
  total_shortage_litres: number;
  villages: Village[];
};

type Tanker = {
  id: string;
  capacity: number;
  available: boolean;
};

type Allocation = {
  tanker_id: string;
  village_id: string;
  village_name: string;
  water_allocated: number;
  distance_km: number;
  priority: number;
};

type Plan = {
  status: string;
  allocations: Allocation[];
  total_shortage: number;
  total_allocated: number;
  remaining_shortage: number;
};

type Simulation = {
  affected_tanker: string;
  message: string;
  original_plan: Plan;
  updated_plan: Plan;
  lost_delivery_capacity: number;
};

type Message = {
  role: "user" | "assistant";
  text: string;
};

type Decision = {
  action: string;
  remarks: string;
  time: string;
  volume: number;
};

type VillageForm = {
  population: string;
  available_water: string;
  priority: string;
};

type TankerForm = {
  capacity: string;
  available: boolean;
};

const format = (value: number) =>
  value.toLocaleString("en-IN");

const compact = (value: number) =>
  `${Math.round(value / 1000)}k`;

const navigation = [
  {
    id: "overview",
    label: "Overview",
    icon: LayoutDashboard
  },
  {
    id: "settlements",
    label: "Settlements",
    icon: MapPin
  },
  {
    id: "allocation",
    label: "Allocation",
    icon: Truck
  },
  {
    id: "crisis",
    label: "Crisis simulator",
    icon: Zap
  },
  {
    id: "copilot",
    label: "AI copilot",
    icon: BrainCircuit
  },
  {
    id: "approval",
    label: "Approval & audit",
    icon: ShieldCheck
  }
] as const;

const emptyForm: VillageForm = {
  population: "",
  available_water: "",
  priority: "1"
};

function App() {

  const [page, setPage] =
    useState<Page>("overview");

  const [data, setData] =
    useState<ScarcityData | null>(null);

  const [plan, setPlan] =
    useState<Plan | null>(null);

  const [tankers, setTankers] =
    useState<Tanker[]>([]);

  const [tankerForms, setTankerForms] =
    useState<Record<string, TankerForm>>({});

  const [savingTanker, setSavingTanker] =
    useState<string | null>(null);

  const [selected, setSelected] =
    useState<string | null>(null);

  const [form, setForm] =
    useState<VillageForm>(emptyForm);

  const [saving, setSaving] =
    useState(false);

  const [resetting, setResetting] =
    useState(false);

  const [notice, setNotice] =
    useState("");

  const [simulation, setSimulation] =
    useState<Simulation | null>(null);

  const [simulating, setSimulating] =
    useState(false);

  const [messages, setMessages] =
    useState<Message[]>([
      {
        role: "assistant",
        text:
          "I can explain the current water shortage, " +
          "tanker allocation and priority rules. " +
          "Ask me about the current scenario."
      }
    ]);

  const [question, setQuestion] =
    useState("");

  const [remarks, setRemarks] =
    useState("");

  const [decisions, setDecisions] =
    useState<Decision[]>([]);

  const [loading, setLoading] =
    useState(true);

  const [refreshing, setRefreshing] =
    useState(false);

  const [error, setError] =
    useState("");

  const [menu, setMenu] =
    useState(false);


  // Load current scenario from Python.

  const loadData = async () => {

    setRefreshing(true);

    try {

      const [
        scarcityResponse,
        planResponse,
        tankerResponse
      ] = await Promise.all([
        fetch(`${API}/scarcity`),
        fetch(`${API}/optimize`),
        fetch(`${API}/tankers`)
      ]);

      if (
        !scarcityResponse.ok ||
        !planResponse.ok ||
        !tankerResponse.ok
      ) {
        throw new Error("Backend unavailable");
      }

      const scarcity: ScarcityData =
        await scarcityResponse.json();

      const allocation: Plan =
        await planResponse.json();

      const fleet: Tanker[] =
        await tankerResponse.json();

      setData(scarcity);
      setPlan(allocation);
      setTankers(fleet);
      setError("");

      return true;

    } catch {

      setError(
        "Could not connect to the Python backend."
      );

      return false;

    } finally {

      setLoading(false);
      setRefreshing(false);
    }
  };


  useEffect(() => {
    void loadData();
  }, []);


  // Synchronize the form when a village
  // is selected or fresh data arrives.

  useEffect(() => {

    if (!selected || !data) {
      return;
    }

    const village = data.villages.find(
      item => item.id === selected
    );

    if (!village) {
      return;
    }

    setForm({
      population: String(village.population),
      available_water: String(
        village.available_water
      ),
      priority: String(village.priority)
    });

  }, [selected, data]);


  // Keep tanker controls synchronized with the active backend scenario.
  useEffect(() => {
    setTankerForms(
      Object.fromEntries(
        tankers.map(tanker => [
          tanker.id,
          {
            capacity: String(tanker.capacity),
            available: tanker.available
          }
        ])
      )
    );
  }, [tankers]);


  const changePage = (next: Page) => {

    setPage(next);
    setMenu(false);
    setNotice("");

    window.scrollTo({
      top: 0,
      behavior: "smooth"
    });
  };


  const selectVillage = (id: string) => {

    setSelected(id);
    setNotice("");
    setError("");
  };


  const updateForm = (
    field: keyof VillageForm,
    value: string
  ) => {

    setForm(previous => ({
      ...previous,
      [field]: value
    }));

    setNotice("");
  };


  // Send edited settlement values
  // to the real Python backend.

  const saveVillage = async () => {

    if (!selected) {
      return;
    }

    const population = Number(form.population);

    const availableWater = Number(
      form.available_water
    );

    const priority = Number(form.priority);

    if (
      form.population.trim() === "" ||
      !Number.isInteger(population) ||
      population < 1 ||
      population > 100000
    ) {

      setError(
        "Population must be between 1 and 1,00,000."
      );

      return;
    }

    if (
      form.available_water.trim() === "" ||
      !Number.isInteger(availableWater) ||
      availableWater < 0 ||
      availableWater > 100000000
    ) {

      setError(
        "Available water must be between 0 and 10,00,00,000 litres."
      );

      return;
    }

    if (![1, 2, 3].includes(priority)) {

      setError("Choose a valid priority.");

      return;
    }

    setSaving(true);
    setError("");
    setNotice("");

    try {

      const response = await fetch(
        `${API}/scenario/villages/${selected}`,
        {
          method: "PUT",

          headers: {
            "Content-Type": "application/json"
          },

          body: JSON.stringify({
            population: population,
            available_water: availableWater,
            priority: priority
          })
        }
      );

      if (!response.ok) {
        throw new Error("Update failed");
      }

      const result: {
        message: string;
        village: Village;
      } = await response.json();

      // Show updated settlement immediately.

      setData(previous => {

        if (!previous) {
          return previous;
        }

        const villages = previous.villages.map(
          village =>
            village.id === result.village.id
              ? result.village
              : village
        );

        return {
          total_villages: villages.length,

          critical_villages: villages.filter(
            village =>
              village.status === "CRITICAL"
          ).length,

          total_shortage_litres: villages.reduce(
            (total, village) =>
              total + village.shortage,
            0
          ),

          villages
        };
      });

      // Fetch the newly optimized plan.

      const refreshed = await loadData();

      if (refreshed) {

        setNotice(
          `${result.village.name} updated. ` +
          `Shortage and allocation recalculated.`
        );

      } else {

        setNotice(
          "Settlement saved, but allocation refresh failed."
        );
      }

      // Previous crisis results may now be stale.

      setSimulation(null);

    } catch {

      setError(
        "Could not save the settlement. " +
        "Check that the backend is running."
      );

    } finally {

      setSaving(false);
    }
  };


  // Restore the original synthetic scenario.

  const resetScenario = async () => {

    const confirmed = window.confirm(
      "Restore all settlements to their original values?"
    );

    if (!confirmed) {
      return;
    }

    setResetting(true);
    setError("");
    setNotice("");

    try {

      const response = await fetch(
        `${API}/scenario/reset`,
        {
          method: "POST"
        }
      );

      if (!response.ok) {
        throw new Error("Reset failed");
      }

      const refreshed = await loadData();

      if (refreshed) {

        setNotice(
          "Original scenario restored successfully."
        );

      } else {

        setNotice(
          "Scenario reset, but dashboard refresh failed."
        );
      }

      setSimulation(null);

    } catch {

      setError(
        "Could not reset the scenario."
      );

    } finally {

      setResetting(false);
    }
  };


  const updateTankerForm = (
    tankerId: string,
    field: keyof TankerForm,
    value: string | boolean
  ) => {
    setTankerForms(previous => ({
      ...previous,
      [tankerId]: {
        ...(previous[tankerId] ?? {
          capacity: "10000",
          available: true
        }),
        [field]: value
      }
    }));
    setNotice("");
    setError("");
  };


  // Save a tanker's capacity and availability to FastAPI.
  const saveTanker = async (tankerId: string) => {
    const values = tankerForms[tankerId];

    if (!values) {
      setError("Tanker settings are not loaded yet.");
      return;
    }

    const capacity = Number(values.capacity);

    if (
      values.capacity.trim() === "" ||
      !Number.isInteger(capacity) ||
      capacity < 1 ||
      capacity > 50000
    ) {
      setError("Tanker capacity must be between 1 and 50,000 litres.");
      return;
    }

    setSavingTanker(tankerId);
    setError("");
    setNotice("");

    try {
      const response = await fetch(
        `${API}/scenario/tankers/${tankerId}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            capacity,
            available: values.available
          })
        }
      );

      if (!response.ok) {
        throw new Error("Tanker update failed");
      }

      const refreshed = await loadData();

      if (!refreshed) {
        throw new Error("Tanker saved but refresh failed");
      }

      setSimulation(null);
      setNotice(
        `${tankerId} updated. Fleet capacity and allocation recalculated.`
      );
    } catch {
      setError(
        `Could not update ${tankerId}. Check the backend and try again.`
      );
    } finally {
      setSavingTanker(null);
    }
  };


  const runSimulation = async (
    tankerId: string
  ) => {

    setSimulating(true);
    setError("");

    try {

      const response = await fetch(
        `${API}/simulate/${tankerId}`
      );

      if (!response.ok) {
        throw new Error("Simulation failed");
      }

      const result: Simulation =
        await response.json();

      setSimulation(result);

    } catch {

      setError(
        "Could not run crisis simulation."
      );

    } finally {

      setSimulating(false);
    }
  };


  const askCopilot = (input: string) => {

    if (!data || !plan || !input.trim()) {
      return;
    }

    const text = input.trim();
    const lower = text.toLowerCase();

    let answer = "";

    if (
      lower.includes("shortage") ||
      lower.includes("deficit")
    ) {

      const highest = [...data.villages].sort(
        (a, b) => b.shortage - a.shortage
      )[0];

      answer =
        `The district has an estimated ` +
        `${format(data.total_shortage_litres)} L ` +
        `daily water deficit. ${highest.name} ` +
        `has the largest absolute deficit at ` +
        `${format(highest.shortage)} L.`;

    } else if (
      lower.includes("priority") ||
      lower.includes("why")
    ) {

      answer =
        "The current solver weights delivered " +
        "water according to settlement priority. " +
        "Priority 1 receives greater weight than " +
        "Priority 2 or 3. Distance is also " +
        "penalized. This is a mathematical " +
        "recommendation, not an official decision.";

    } else if (
      lower.includes("breakdown") ||
      lower.includes("fail") ||
      lower.includes("t01")
    ) {

      if (simulation) {

        answer =
          `The latest simulation removed ` +
          `${simulation.affected_tanker}. ` +
          `The revised plan allocates ` +
          `${format(
            simulation.updated_plan.total_allocated
          )} L compared with ` +
          `${format(
            simulation.original_plan.total_allocated
          )} L originally.`;

      } else {

        answer =
          "No breakdown has been simulated yet. " +
          "Open the Crisis Simulator and select a tanker.";
      }

    } else if (
      lower.includes("remaining") ||
      lower.includes("uncovered")
    ) {

      answer =
        `The current plan covers ` +
        `${format(plan.total_allocated)} L. ` +
        `${format(plan.remaining_shortage)} L ` +
        `remains uncovered.`;

    } else if (
      lower.includes("allocation") ||
      lower.includes("tanker")
    ) {

      const assignments = plan.allocations
        .map(
          item =>
            `${item.tanker_id} to ` +
            `${item.village_name}: ` +
            `${format(item.water_allocated)} L`
        )
        .join(". ");

      answer =
        `Current assignments: ${assignments}. ` +
        `Solver status: ${plan.status}.`;

    } else {

      answer =
        "I currently support questions about " +
        "shortage, allocation, priority, tankers, " +
        "uncovered demand and breakdowns. " +
        "This is a rule-based assistant, not " +
        "a connected LLM yet.";
    }

    setMessages(previous => [
      ...previous,
      {
        role: "user",
        text
      },
      {
        role: "assistant",
        text: answer
      }
    ]);

    setQuestion("");
  };


  const recordDecision = (
    action: string
  ) => {

    if (!plan || !remarks.trim()) {
      return;
    }

    setDecisions(previous => [
      {
        action,
        remarks,
        time: new Date().toLocaleString(),
        volume: plan.total_allocated
      },
      ...previous
    ]);

    setRemarks("");
  };


  if (loading) {

    return (
      <div className="startup">

        <Droplets size={42} />

        <h1>WATER / OPERATIONS</h1>

        <p>Loading district intelligence...</p>

      </div>
    );
  }


  if (!data || !plan) {

    return (
      <div className="startup">

        <AlertTriangle size={42} />

        <h1>Connection unavailable</h1>

        <p>{error}</p>

        <button
          className="primary-button"
          onClick={() => void loadData()}
        >
          Retry connection
        </button>

      </div>
    );
  }


  const selectedVillage =
    data.villages.find(
      village => village.id === selected
    );

  const previewDemand =
    Number(form.population) * 55;

  const previewShortage = Math.max(
    0,
    previewDemand - Number(form.available_water)
  );

  const validPreview =
    form.population.trim() !== "" &&
    form.available_water.trim() !== "" &&
    Number.isInteger(Number(form.population)) &&
    Number(form.population) > 0 &&
    Number(form.population) <= 100000 &&
    Number.isInteger(Number(form.available_water)) &&
    Number(form.available_water) >= 0 &&
    Number(form.available_water) <= 100000000;

  const coverage =
    data.total_shortage_litres > 0
      ? plan.total_allocated /
        data.total_shortage_litres * 100
      : 100;

  const highestShortage = Math.max(
    ...data.villages.map(v => v.shortage)
  );

  const chartData = [...data.villages]
    .sort((a, b) => b.shortage - a.shortage)
    .map(v => ({
      name: v.name,
      deficit: v.shortage,
      id: v.id
    }));

  const coverageData = [
    {
      name: "Covered",
      value: plan.total_allocated
    },
    {
      name: "Uncovered",
      value: plan.remaining_shortage
    }
  ];

  const availableCapacity = tankers
    .filter(t => t.available)
    .reduce(
      (total, t) => total + t.capacity,
      0
    );


  return (

    <div className="app-shell">

      {/* GLOBAL NAVIGATION */}

      <header className="topbar">

        <button
          className="wordmark"
          onClick={() => changePage("overview")}
        >

          <span className="logo-mark">
            <Droplets size={23} />
          </span>

          <span>
            WATER
            <span className="wordmark-divider">/</span>
            OPERATIONS

            <small>
              RESOURCE INTELLIGENCE SYSTEM
            </small>
          </span>

        </button>


        <button
          className="mobile-toggle"
          onClick={() => setMenu(!menu)}
          aria-label="Toggle navigation"
        >

          {menu ? <X /> : <Menu />}

        </button>


        <nav className={
          menu ? "topnav open" : "topnav"
        }>

          {navigation.map(item => {

            const Icon = item.icon;

            return (

              <button
                key={item.id}
                className={
                  page === item.id
                    ? "nav-link active"
                    : "nav-link"
                }
                onClick={() =>
                  changePage(item.id)
                }
              >

                <Icon size={16} />

                {item.label}

              </button>
            );
          })}

        </nav>


        <div className="top-status">

          <span />

          BACKEND CONNECTED

        </div>

      </header>


      <main className="workspace">

        <div className="breadcrumb">

          <span>MAHARASHTRA</span>

          <ChevronRight size={13} />

          <span>PUNE DISTRICT</span>

          <ChevronRight size={13} />

          <span>
            {navigation
              .find(item => item.id === page)
              ?.label.toUpperCase()}
          </span>

        </div>


        {error && (

          <div className="error-banner">

            {error}

          </div>

        )}


        {/* PAGE 1: OVERVIEW */}

        {page === "overview" && (

          <>

            <section className="hero">

              <div>

                <div className="issue-label">

                  <span />

                  01 / DISTRICT WATER INTELLIGENCE

                </div>

                <h1>
                  Water under
                  <br />
                  <em>pressure.</em>
                </h1>

                <p>
                  Assess rural drinking-water deficits
                  and coordinate constrained emergency
                  tanker allocation.
                </p>

              </div>


              <div className="hero-controls">

                <div className="scenario-label">

                  <span>SYNTHETIC SCENARIO</span>

                  <strong>
                    Pune rural settlements
                  </strong>

                  <small>
                    Planning reference:
                    55 L/person/day
                  </small>

                </div>

                <button
                  className="primary-button"
                  disabled={refreshing}
                  onClick={() => void loadData()}
                >

                  <RefreshCw
                    size={17}
                    className={
                      refreshing ? "spin" : ""
                    }
                  />

                  {refreshing
                    ? "Updating..."
                    : "Refresh analysis"}

                </button>

              </div>

            </section>


            <section className="summary-band">

              <div className="summary-item">

                <div className="summary-label">

                  <Droplets size={17} />

                  DAILY WATER DEFICIT

                </div>

                <strong className="amber">

                  {format(
                    data.total_shortage_litres
                  )}

                  <small> L</small>

                </strong>

                <p>
                  Across monitored settlements
                </p>

              </div>


              <div className="summary-item">

                <div className="summary-label">

                  <Truck size={17} />

                  EMERGENCY SUPPLY

                </div>

                <strong>

                  {format(plan.total_allocated)}

                  <small> L</small>

                </strong>

                <p>
                  {plan.allocations.length}
                  {" "}recommended assignments
                </p>

              </div>


              <div className="summary-item">

                <div className="summary-label">

                  <AlertTriangle size={17} />

                  CRITICAL SETTLEMENTS

                </div>

                <strong className="terracotta">

                  {String(
                    data.critical_villages
                  ).padStart(2, "0")}

                  <small>
                    {" "} / {data.total_villages}
                  </small>

                </strong>

                <p>
                  Classified by shortage severity
                </p>

              </div>

            </section>


            <section className="visual-grid">

              <article className="surface">

                <div className="panel-heading">

                  <div>

                    <div className="panel-index">

                      <BarChart3 size={16} />

                      01 / SCARCITY ANALYSIS

                    </div>

                    <h2>
                      Where water is missing.
                    </h2>

                    <p>
                      Daily unmet demand by
                      settlement, litres.
                    </p>

                  </div>

                  <div className="panel-stat">

                    <span>HIGHEST DEFICIT</span>

                    <strong>

                      {format(highestShortage)} L

                    </strong>

                  </div>

                </div>


                <div className="chart-container">

                  <ResponsiveContainer
                    width="100%"
                    height="100%"
                  >

                    <BarChart
                      data={chartData}
                      layout="vertical"
                      margin={{
                        top: 10,
                        right: 25,
                        left: 10,
                        bottom: 5
                      }}
                    >

                      <CartesianGrid
                        horizontal={false}
                        stroke="#303945"
                        strokeDasharray="3 5"
                      />

                      <XAxis
                        type="number"
                        tickFormatter={compact}
                        stroke="#89929e"
                        fontSize={11}
                        axisLine={false}
                        tickLine={false}
                      />

                      <YAxis
                        type="category"
                        dataKey="name"
                        width={85}
                        stroke="#c2c8d0"
                        fontSize={12}
                        axisLine={false}
                        tickLine={false}
                      />

                      <Tooltip
                        cursor={{
                          fill: "#252d38"
                        }}
                        contentStyle={{
                          background: "#202832",
                          border:
                            "1px solid #414b59",
                          borderRadius: "8px"
                        }}
                        formatter={value =>
                          `${format(
                            Number(value)
                          )} L`
                        }
                      />

                      <Bar
                        dataKey="deficit"
                        name="Water deficit"
                        radius={[0, 5, 5, 0]}
                        barSize={23}
                        onClick={entry =>
                          selectVillage(
                            String(entry.id)
                          )
                        }
                      >

                        {chartData.map(entry => (

                          <Cell
                            key={entry.id}
                            fill={
                              entry.id === selected
                                ? "#f0c384"
                                : entry.deficit ===
                                  highestShortage
                                ? "#b98473"
                                : "#71889f"
                            }
                            cursor="pointer"
                          />

                        ))}

                      </Bar>

                    </BarChart>

                  </ResponsiveContainer>

                </div>

                <div className="chart-note">

                  Select a bar to highlight a settlement.

                </div>

              </article>


              <article className="surface">

                <div className="panel-index">

                  <Activity size={16} />

                  02 / FLEET COVERAGE

                </div>

                <h2>Capacity versus need.</h2>

                <p>
                  Share of daily shortage addressed
                  by the current allocation.
                </p>


                <div className="donut-container">

                  <ResponsiveContainer
                    width="100%"
                    height="100%"
                  >

                    <PieChart>

                      <Pie
                        data={coverageData}
                        dataKey="value"
                        innerRadius="72%"
                        outerRadius="92%"
                        startAngle={90}
                        endAngle={-270}
                        stroke="none"
                        paddingAngle={2}
                      >

                        <Cell fill="#c8d6e5" />

                        <Cell fill="#303945" />

                      </Pie>

                      <Tooltip
                        formatter={value =>
                          `${format(
                            Number(value)
                          )} L`
                        }
                        contentStyle={{
                          background: "#202832",
                          border:
                            "1px solid #414b59",
                          borderRadius: "8px"
                        }}
                      />

                    </PieChart>

                  </ResponsiveContainer>


                  <div className="donut-centre">

                    <strong>
                      {coverage.toFixed(1)}%
                    </strong>

                    <span>COVERED</span>

                  </div>

                </div>


                <div className="legend">

                  <div>

                    <span className="legend-dot covered" />

                    <span>Planned supply</span>

                    <strong>

                      {format(plan.total_allocated)} L

                    </strong>

                  </div>

                  <div>

                    <span className="legend-dot uncovered" />

                    <span>Remaining deficit</span>

                    <strong>

                      {format(
                        plan.remaining_shortage
                      )} L

                    </strong>

                  </div>

                </div>

              </article>

            </section>


            <section className="module-shortcuts">

              <div>

                <div className="panel-index">

                  EXPLORE THE SYSTEM

                </div>

                <h2>
                  From monitoring to action.
                </h2>

              </div>


              <div className="shortcut-grid">

                {navigation.slice(1).map(item => {

                  const Icon = item.icon;

                  return (

                    <button
                      className="shortcut"
                      key={item.id}
                      onClick={() =>
                        changePage(item.id)
                      }
                    >

                      <Icon size={24} />

                      <strong>{item.label}</strong>

                      <ArrowUpRight size={17} />

                    </button>

                  );
                })}

              </div>

            </section>

          </>

        )}


        {/* PAGE 2: EDITABLE SETTLEMENTS */}

        {page === "settlements" && (

          <>

            <section className="page-hero">

              <div className="issue-label">

                <span />

                02 / SETTLEMENT INTELLIGENCE

              </div>

              <h1>
                Understand every
                <em> settlement.</em>
              </h1>

              <p>
                Edit field conditions, inspect
                water demand and immediately
                recalculate district allocation.
              </p>

            </section>


            {notice && (

              <div className="scenario-success">

                <CircleCheck size={20} />

                {notice}

              </div>

            )}


            <div className="page-grid">

              <article className="surface">

                <div className="panel-index">

                  <MapPin size={16} />

                  SETTLEMENT REGISTER

                </div>


                <div className="scenario-heading">

                  <div>

                    <h2>Water conditions.</h2>

                    <p>
                      Select a settlement to edit
                      its current scenario.
                    </p>

                  </div>

                  <button
                    className="reset-button"
                    disabled={resetting || saving}
                    onClick={() =>
                      void resetScenario()
                    }
                  >

                    <RotateCcw size={15} />

                    {resetting
                      ? "Resetting..."
                      : "Reset all"}

                  </button>

                </div>


                <div className="settlement-list">

                  {data.villages.map((v, index) => (

                    <button
                      key={v.id}
                      className={
                        selected === v.id
                          ? "settlement-row selected"
                          : "settlement-row"
                      }
                      onClick={() =>
                        selectVillage(v.id)
                      }
                    >

                      <span className="settlement-number">

                        {String(index + 1)
                          .padStart(2, "0")}

                      </span>

                      <span className="settlement-name">

                        <strong>{v.name}</strong>

                        <small>
                          {format(v.population)} residents
                        </small>

                      </span>

                      <span className="settlement-deficit">

                        {format(v.shortage)} L

                        <small>
                          {v.shortage_percentage.toFixed(1)}
                          % deficit
                        </small>

                      </span>

                      <span
                        className={
                          `risk-tag ` +
                          v.status.toLowerCase()
                        }
                      >

                        {v.status}

                      </span>

                      <ChevronRight size={17} />

                    </button>

                  ))}

                </div>


                <div className="scenario-register-footer">

                  <Database size={15} />

                  {data.total_villages}
                  {" "}settlements in active scenario

                </div>

              </article>


              <article className="surface detail-panel">

                <div className="panel-index">

                  <Settings2 size={16} />

                  SCENARIO EDITOR

                </div>


                {selectedVillage ? (

                  <>

                    <div className="scenario-heading">

                      <div>

                        <h2>{selectedVillage.name}</h2>

                        <p>
                          {selectedVillage.id}
                          {" · "}
                          Current conditions
                        </p>

                      </div>

                      <span className="editing-tag">

                        <span />

                        EDITABLE

                      </span>

                    </div>


                    <div className="detail-metrics">

                      <div>

                        <span>Current demand</span>

                        <strong>

                          {format(
                            selectedVillage.required_water
                          )} L

                        </strong>

                      </div>


                      <div>

                        <span>Current deficit</span>

                        <strong className="amber">

                          {format(
                            selectedVillage.shortage
                          )} L

                        </strong>

                      </div>

                    </div>


                    <div className="scenario-form">

                      <label>

                        <span>

                          Population

                        </span>

                        <small>
                          Number of residents
                        </small>

                        <input
                          type="number"
                          min="1"
                          max="100000"
                          step="1"
                          value={form.population}
                          onChange={event =>
                            updateForm(
                              "population",
                              event.target.value
                            )
                          }
                        />

                      </label>


                      <label>

                        <span>

                          Available water

                        </span>

                        <small>
                          Litres available for the day
                        </small>

                        <div className="water-input">

                          <input
                            type="number"
                            min="0"
                            max="100000000"
                            step="1"
                            value={form.available_water}
                            onChange={event =>
                              updateForm(
                                "available_water",
                                event.target.value
                              )
                            }
                          />

                          <span>L</span>

                        </div>

                      </label>


                      <label>

                        <span>

                          Operational priority

                        </span>

                        <small>
                          Relative allocation weight
                        </small>

                        <select
                          value={form.priority}
                          onChange={event =>
                            updateForm(
                              "priority",
                              event.target.value
                            )
                          }
                        >

                          <option value="1">
                            Priority 1 — Highest
                          </option>

                          <option value="2">
                            Priority 2 — Medium
                          </option>

                          <option value="3">
                            Priority 3 — Lower
                          </option>

                        </select>

                      </label>

                    </div>


                    <div className="live-preview">

                      <div className="preview-header">

                        <Activity size={17} />

                        LIVE CALCULATION PREVIEW

                      </div>

                      {validPreview ? (

                        <>

                          <div>

                            <span>
                              Required water
                            </span>

                            <strong>

                              {format(previewDemand)} L

                            </strong>

                          </div>

                          <div>

                            <span>
                              Estimated deficit
                            </span>

                            <strong className="amber">

                              {format(previewShortage)} L

                            </strong>

                          </div>

                        </>

                      ) : (

                        <p>
                          Enter valid population and
                          water values to preview.
                        </p>

                      )}

                      <small>
                        Preview uses 55 L/person/day.
                        Save to run the backend calculation.
                      </small>

                    </div>


                    <button
                      className="primary-button scenario-save"
                      disabled={
                        saving ||
                        resetting ||
                        !validPreview
                      }
                      onClick={() =>
                        void saveVillage()
                      }
                    >

                      <Save size={19} />

                      {saving
                        ? "Recalculating scenario..."
                        : "Update scenario"}

                      <ArrowUpRight size={18} />

                    </button>


                    <div className="scenario-footnote">

                      Changes update the active
                      prototype scenario. They do not
                      affect real government records.

                    </div>

                  </>

                ) : (

                  <div className="empty-state">

                    <MapPin size={42} />

                    <h3>
                      Select a settlement
                    </h3>

                    <p>
                      Choose a village from the
                      register to edit its conditions.
                    </p>

                  </div>

                )}

              </article>

            </div>

          </>

        )}


        {/* PAGE 3: ALLOCATION */}

        {page === "allocation" && (

          <>

            <section className="page-hero">

              <div className="issue-label">

                <span />

                03 / FLEET & OPTIMIZATION

              </div>

              <h1>
                Move water
                <em> intelligently.</em>
              </h1>

              <p>
                Inspect available fleet capacity and
                constraint-based delivery recommendations.
              </p>

            </section>


            <section className="summary-band">

              <div className="summary-item">

                <div className="summary-label">

                  TOTAL FLEET

                </div>

                <strong>{tankers.length}</strong>

                <p>Registered tankers</p>

              </div>


              <div className="summary-item">

                <div className="summary-label">

                  AVAILABLE CAPACITY

                </div>

                <strong>

                  {format(availableCapacity)}

                  <small> L</small>

                </strong>

                <p>Current fleet availability</p>

              </div>


              <div className="summary-item">

                <div className="summary-label">

                  OPTIMIZED SUPPLY

                </div>

                <strong className="amber">

                  {format(plan.total_allocated)}

                  <small> L</small>

                </strong>

                <p>
                  Solver status: {plan.status}
                </p>

              </div>

            </section>


            <div className="page-grid">

              <article className="surface">

                <div className="panel-index">

                  <Truck size={16} />

                  FLEET REGISTER

                </div>

                <h2>Available resources.</h2>

                <p>
                  Tanker capacity and availability
                  from the Python backend.
                </p>


                {notice && (
                  <div className="fleet-feedback success">
                    <CircleCheck size={17} />
                    {notice}
                  </div>
                )}

                <div className="fleet-editor-list">
                  {tankers.map(t => {
                    const values = tankerForms[t.id] ?? {
                      capacity: String(t.capacity),
                      available: t.available
                    };

                    return (
                      <section className="fleet-editor-card" key={t.id}>
                        <div className="fleet-card-heading">
                          <div className="fleet-card-identity">
                            <div className="dispatch-icon">
                              <Truck size={21} />
                            </div>
                            <div>
                              <strong>{t.id}</strong>
                              <small>Water tanker</small>
                            </div>
                          </div>
                          <span className={
                            values.available
                              ? "fleet-state available"
                              : "fleet-state unavailable"
                          }>
                            <span />
                            {values.available ? "Available" : "Unavailable"}
                          </span>
                        </div>

                        <label className="fleet-capacity-field">
                          <span>Carrying capacity</span>
                          <div className="fleet-capacity-input">
                            <input
                              type="number"
                              min="1"
                              max="50000"
                              step="500"
                              value={values.capacity}
                              onChange={event =>
                                updateTankerForm(
                                  t.id,
                                  "capacity",
                                  event.target.value
                                )
                              }
                            />
                            <span>litres</span>
                          </div>
                        </label>

                        <div className="fleet-availability">
                          <span>Operational status</span>
                          <div className="fleet-status-options">
                            <button
                              type="button"
                              className={
                                values.available
                                  ? "fleet-status-option active"
                                  : "fleet-status-option"
                              }
                              aria-pressed={values.available}
                              onClick={() =>
                                updateTankerForm(t.id, "available", true)
                              }
                            >
                              <CircleCheck size={15} />
                              Available
                            </button>
                            <button
                              type="button"
                              className={
                                !values.available
                                  ? "fleet-status-option inactive active"
                                  : "fleet-status-option inactive"
                              }
                              aria-pressed={!values.available}
                              onClick={() =>
                                updateTankerForm(t.id, "available", false)
                              }
                            >
                              <AlertTriangle size={15} />
                              Unavailable
                            </button>
                          </div>
                        </div>

                        <button
                          type="button"
                          className="fleet-save-button"
                          disabled={savingTanker !== null}
                          onClick={() => void saveTanker(t.id)}
                        >
                          <Save size={16} />
                          {savingTanker === t.id
                            ? "Updating fleet..."
                            : "Save tanker settings"}
                          <ArrowUpRight size={16} />
                        </button>
                      </section>
                    );
                  })}
                </div>

              </article>


              <article className="surface">

                <div className="panel-index">

                  <Activity size={16} />

                  OR-TOOLS OUTPUT

                </div>

                <h2>Recommended dispatch.</h2>

                <p>
                  Mathematically generated allocation.
                </p>


                <div className="solver-line">

                  <span />

                  SOLVER: {plan.status}

                </div>


                <div className="dispatch-list">

                  {plan.allocations.map(
                    (a, index) => (

                      <div
                        className="dispatch-row"
                        key={
                          `${a.tanker_id}-${index}`
                        }
                      >

                        <div className="dispatch-icon">

                          <Truck size={21} />

                        </div>

                        <div>

                          <strong>

                            {a.tanker_id}
                            {" → "}
                            {a.village_name}

                          </strong>

                          <small>

                            {a.distance_km} km

                            {" · "}

                            Priority {a.priority}

                          </small>

                        </div>

                        <strong className="dispatch-volume">

                          {format(
                            a.water_allocated
                          )}

                          <small>LITRES</small>

                        </strong>

                      </div>

                    )
                  )}

                </div>


                <button
                  className="secondary-button"
                  onClick={() =>
                    changePage("approval")
                  }
                >

                  <ShieldCheck size={18} />

                  Review recommendation

                  <ArrowUpRight size={17} />

                </button>

              </article>

            </div>

          </>

        )}


        {/* PAGE 4: CRISIS SIMULATOR */}

        {page === "crisis" && (

          <>

            <section className="page-hero">

              <div className="issue-label">

                <span />

                04 / DISRUPTION & REPLANNING

              </div>

              <h1>
                When conditions
                <em> change.</em>
              </h1>

              <p>
                Simulate tanker breakdowns and
                observe how the optimization engine
                recalculates the allocation.
              </p>

            </section>


            <div className="page-grid">

              <article className="surface">

                <div className="panel-index">

                  <Zap size={16} />

                  FAILURE INJECTION

                </div>

                <h2>Trigger a disruption.</h2>

                <p>
                  Select a tanker to temporarily
                  remove it from the simulation.
                  The original fleet remains unchanged.
                </p>


                <div className="crisis-controls">

                  {tankers.map(t => (

                    <button
                      key={t.id}
                      className={
                        simulation?.affected_tanker === t.id
                          ? "crisis-button active"
                          : "crisis-button"
                      }
                      disabled={simulating}
                      onClick={() =>
                        void runSimulation(t.id)
                      }
                    >

                      <Truck size={23} />

                      <span>

                        <strong>{t.id} breakdown</strong>

                        <small>

                          Remove {format(t.capacity)} L
                          capacity

                        </small>

                      </span>

                      <Zap size={17} />

                    </button>

                  ))}

                </div>


                <div className="detail-notice">

                  <ShieldCheck size={20} />

                  Sandbox simulation only.
                  No real dispatch is affected.

                </div>


                <div className="detail-notice">

                  <Activity size={20} />

                  Replanning uses the current edited
                  settlement scenario and active fleet.
                  The selected breakdown is temporary.

                </div>

              </article>


              <article className="surface">

                <div className="panel-index">

                  <BarChart3 size={16} />

                  BEFORE / AFTER

                </div>

                <h2>Impact of disruption.</h2>


                {simulation ? (

                  <>

                    <p>{simulation.message}</p>


                    <div className="comparison">

                      <div>

                        <span>ORIGINAL PLAN</span>

                        <strong>

                          {format(
                            simulation.original_plan
                              .total_allocated
                          )} L

                        </strong>

                        <div className="comparison-track">

                          <div
                            className="comparison-before"
                            style={{ width: "100%" }}
                          />

                        </div>

                      </div>


                      <div>

                        <span>REVISED PLAN</span>

                        <strong className="terracotta">

                          {format(
                            simulation.updated_plan
                              .total_allocated
                          )} L

                        </strong>

                        <div className="comparison-track">

                          <div
                            className="comparison-after"
                            style={{
                              width:
                                `${
                                  simulation.original_plan
                                    .total_allocated > 0
                                    ? simulation.updated_plan
                                        .total_allocated /
                                      simulation.original_plan
                                        .total_allocated *
                                      100
                                    : 0
                                }%`
                            }}
                          />

                        </div>

                      </div>

                    </div>


                    <div className="loss-box">

                      <span>
                        Lost delivery capacity
                      </span>

                      <strong>

                        {format(
                          simulation.lost_delivery_capacity
                        )} L

                      </strong>

                    </div>


                    <h3>Revised assignments</h3>

                    {simulation.updated_plan
                      .allocations.map(
                        (a, index) => (

                          <div
                            className="simple-row"
                            key={index}
                          >

                            <span>

                              {a.tanker_id}
                              {" → "}
                              {a.village_name}

                            </span>

                            <strong>

                              {format(
                                a.water_allocated
                              )} L

                            </strong>

                          </div>

                        )
                      )}

                  </>

                ) : (

                  <div className="empty-state">

                    <Zap size={45} />

                    <h3>
                      No disruption simulated
                    </h3>

                    <p>
                      Select a tanker breakdown
                      to generate a revised plan.
                    </p>

                  </div>

                )}

              </article>

            </div>

          </>

        )}


        {/* PAGE 5: COPILOT */}

        {page === "copilot" && (

          <>

            <section className="page-hero">

              <div className="issue-label">

                <span />

                05 / OPERATIONS INTELLIGENCE

              </div>

              <h1>
                Ask better
                <em> questions.</em>
              </h1>

              <p>
                Explore current water conditions,
                allocation decisions and simulated
                disruptions.
              </p>

            </section>


            <div className="copilot-grid">

              <article className="surface chat-panel">

                <div className="chat-header">

                  <div className="dispatch-icon">

                    <BrainCircuit size={23} />

                  </div>

                  <div>

                    <h2>Operations Copilot</h2>

                    <p>
                      Deterministic scenario assistant
                    </p>

                  </div>

                </div>


                <div className="chat-messages">

                  {messages.map(
                    (message, index) => (

                      <div
                        key={index}
                        className={
                          `message ${message.role}`
                        }
                      >

                        <small>

                          {message.role === "user"
                            ? "YOU"
                            : "OPERATIONS COPILOT"}

                        </small>

                        <p>{message.text}</p>

                      </div>

                    )
                  )}

                </div>


                <div className="suggested-questions">

                  {[
                    "Which village has the highest shortage?",
                    "Why this allocation?",
                    "How much demand remains uncovered?",
                    "What if T01 breaks down?"
                  ].map(item => (

                    <button
                      key={item}
                      onClick={() =>
                        askCopilot(item)
                      }
                    >

                      {item}

                    </button>

                  ))}

                </div>


                <form
                  className="chat-input"
                  onSubmit={event => {

                    event.preventDefault();

                    askCopilot(question);

                  }}
                >

                  <input
                    value={question}
                    onChange={event =>
                      setQuestion(event.target.value)
                    }
                    placeholder="Ask about the current scenario..."
                  />

                  <button
                    type="submit"
                    aria-label="Send question"
                  >

                    <Send size={20} />

                  </button>

                </form>

              </article>


              <article className="surface">

                <div className="panel-index">

                  <Database size={16} />

                  ACTIVE CONTEXT

                </div>

                <h2>What I can access.</h2>

                <p>
                  Current synthetic data and the latest
                  allocation returned by the backend.
                </p>


                <div className="detail-metrics">

                  <div>

                    <span>Settlements</span>

                    <strong>
                      {data.total_villages}
                    </strong>

                  </div>

                  <div>

                    <span>Water deficit</span>

                    <strong>

                      {format(
                        data.total_shortage_litres
                      )} L

                    </strong>

                  </div>

                  <div>

                    <span>Planned supply</span>

                    <strong>

                      {format(
                        plan.total_allocated
                      )} L

                    </strong>

                  </div>

                  <div>

                    <span>Latest disruption</span>

                    <strong>

                      {simulation
                        ? simulation.affected_tanker
                        : "None"}

                    </strong>

                  </div>

                </div>


                <div className="detail-notice">

                  <AlertTriangle size={20} />

                  This assistant currently uses
                  frontend rules. It is not yet
                  connected to Gemini or another LLM.

                </div>

              </article>

            </div>

          </>

        )}


        {/* PAGE 6: APPROVAL & AUDIT */}

        {page === "approval" && (

          <>

            <section className="page-hero">

              <div className="issue-label">

                <span />

                06 / HUMAN DECISION CONTROL

              </div>

              <h1>
                Authority remains
                <em> human.</em>
              </h1>

              <p>
                Review the recommendation and
                record a simulated approval or
                rejection with official remarks.
              </p>

            </section>


            <div className="page-grid">

              <article className="surface">

                <div className="panel-index">

                  <ShieldCheck size={16} />

                  RECOMMENDATION REVIEW

                </div>

                <h2>Plan awaiting review.</h2>

                <p>
                  This records a prototype decision,
                  not an actual dispatch authorization.
                </p>


                <div className="detail-metrics">

                  <div>

                    <span>Planned delivery</span>

                    <strong>

                      {format(
                        plan.total_allocated
                      )} L

                    </strong>

                  </div>


                  <div>

                    <span>Assignments</span>

                    <strong>

                      {plan.allocations.length}

                    </strong>

                  </div>


                  <div>

                    <span>Uncovered demand</span>

                    <strong className="amber">

                      {format(
                        plan.remaining_shortage
                      )} L

                    </strong>

                  </div>


                  <div>

                    <span>Solver status</span>

                    <strong>{plan.status}</strong>

                  </div>

                </div>


                <label className="remarks-label">

                  OFFICIAL REMARKS

                </label>

                <textarea
                  value={remarks}
                  onChange={event =>
                    setRemarks(event.target.value)
                  }
                  placeholder={
                    "Enter a reason for approving " +
                    "or rejecting this recommendation..."
                  }
                />


                <div className="decision-buttons">

                  <button
                    className="reject-button"
                    disabled={!remarks.trim()}
                    onClick={() =>
                      recordDecision("REJECTED")
                    }
                  >

                    <X size={19} />

                    Reject plan

                  </button>


                  <button
                    className="primary-button"
                    disabled={!remarks.trim()}
                    onClick={() =>
                      recordDecision("APPROVED")
                    }
                  >

                    <ShieldCheck size={19} />

                    Approve plan

                  </button>

                </div>

              </article>


              <article className="surface">

                <div className="panel-index">

                  <Clock size={16} />

                  DECISION HISTORY

                </div>

                <h2>Audit activity.</h2>

                <p>
                  Decisions recorded during this
                  browser session.
                </p>


                {decisions.length === 0 ? (

                  <div className="empty-state">

                    <CircleDashed size={45} />

                    <h3>No decisions yet</h3>

                    <p>
                      Approved or rejected plans
                      will appear here.
                    </p>

                  </div>

                ) : (

                  <div className="audit-list">

                    {decisions.map(
                      (decision, index) => (

                        <div
                          className="audit-entry"
                          key={index}
                        >

                          <CircleCheck size={22} />

                          <div>

                            <strong>

                              {decision.action}

                            </strong>

                            <small>

                              {decision.time}

                            </small>

                            <p>

                              {decision.remarks}

                            </p>

                            <small>

                              Reviewed volume:
                              {" "}
                              {format(
                                decision.volume
                              )} L

                            </small>

                          </div>

                        </div>

                      )
                    )}

                  </div>

                )}

              </article>

            </div>

          </>

        )}


        <footer className="footer">

          <span>

            WATER / OPERATIONS

            {" · "}

            DECISION SUPPORT PROTOTYPE

          </span>

          <span>

            SYNTHETIC DATA

            {" · "}

            NO LIVE GOVERNMENT CONNECTION

          </span>

        </footer>

      </main>

    </div>
  );
}

export default App;