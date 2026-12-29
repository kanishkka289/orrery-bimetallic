// Handcrafted Brass Orrery Levels
// Angles are in degrees (0 = 3 o'clock, 90 = 6 o'clock, etc.)
// couplings: [{ target: planetIndex, ratio: number }]
// When planet i rotates by delta, coupled target rotates by delta * ratio.

const ORRERY_LEVELS = [
  {
    id: 1,
    title: "I. The Solar Spark",
    description: "Uncoupled brass rings. Drag each planet to its glowing sigil.",
    par: 2,
    planets: [
      {
        name: "Mercury",
        radiusFrac: 0.24,
        size: 10,
        color: "#d4b483",
        rimColor: "#f3d07a",
        startAngle: 45,
        targetAngle: 270,
        motorSpeed: 18,
        couplings: []
      },
      {
        name: "Venus",
        radiusFrac: 0.42,
        size: 14,
        color: "#e89f58",
        rimColor: "#ffd29d",
        startAngle: 180,
        targetAngle: 0,
        motorSpeed: 11,
        couplings: []
      }
    ]
  },
  {
    id: 2,
    title: "II. Twin Gears",
    description: "Dual-target challenge: trip both heat latches across split lanes before unstable tiles crumble (2s).",
    par: 3,
    hasBimetallic: true,
    initialHeat: 0.25,
    levelRules: {
      requireAllLatches: true,
      crumbleOnStep: true
    },
    circuitLatches: [
      { id: "L1", ringIdx: 0, angle: 90, condition: "HEAT_WARM", label: "Warm Relay (≥30%)" },
      { id: "L2", ringIdx: 1, angle: 270, condition: "HEAT_CRITICAL", label: "Critical Relay (≥65%)" }
    ],
    unstableTiles: [
      { ringIdx: 0, angle: 135, crumbleTime: 2.0 },
      { ringIdx: 1, angle: 225, crumbleTime: 2.0 }
    ],
    planets: [
      {
        name: "Mercury",
        radiusFrac: 0.25,
        size: 11,
        color: "#c8b08a",
        rimColor: "#f3d07a",
        startAngle: 0,
        targetAngle: 90,
        motorSpeed: 16,
        couplings: [{ target: 1, ratio: 0.5 }]
      },
      {
        name: "Tellus",
        radiusFrac: 0.46,
        size: 15,
        color: "#4ea8de",
        rimColor: "#90e0ef",
        startAngle: 135,
        targetAngle: 180,
        motorSpeed: 8,
        hasMoon: true,
        couplings: []
      }
    ]
  },
  {
    id: 3,
    title: "III. Retrograde Watch",
    description: "A reversing bevel gear turns Mars backward (-1:1).",
    par: 4,
    planets: [
      {
        name: "Mercury",
        radiusFrac: 0.21,
        size: 10,
        color: "#d4b483",
        rimColor: "#f3d07a",
        startAngle: 300,
        targetAngle: 60,
        motorSpeed: 20,
        couplings: [{ target: 1, ratio: 1 }]
      },
      {
        name: "Tellus",
        radiusFrac: 0.37,
        size: 14,
        color: "#4ea8de",
        rimColor: "#90e0ef",
        startAngle: 120,
        targetAngle: 240,
        motorSpeed: 12,
        hasMoon: true,
        couplings: [{ target: 2, ratio: -1 }]
      },
      {
        name: "Mars",
        radiusFrac: 0.53,
        size: 12,
        color: "#d95d39",
        rimColor: "#f0a287",
        startAngle: 60,
        targetAngle: 300,
        motorSpeed: -12,
        couplings: []
      }
    ]
  },
  {
    id: 4,
    title: "IV. The Saturnian Ring",
    description: "Chained brass ratios. Watch how the outer ring responds.",
    par: 5,
    planets: [
      {
        name: "Venus",
        radiusFrac: 0.22,
        size: 12,
        color: "#e89f58",
        rimColor: "#ffd29d",
        startAngle: 90,
        targetAngle: 270,
        motorSpeed: 18,
        couplings: [{ target: 1, ratio: 0.5 }]
      },
      {
        name: "Mars",
        radiusFrac: 0.38,
        size: 12,
        color: "#d95d39",
        rimColor: "#f0a287",
        startAngle: 180,
        targetAngle: 0,
        motorSpeed: 9,
        couplings: [{ target: 2, ratio: 0.5 }]
      },
      {
        name: "Saturn",
        radiusFrac: 0.56,
        size: 18,
        color: "#e0c078",
        rimColor: "#fff0bd",
        hasRing: true,
        startAngle: 45,
        targetAngle: 135,
        motorSpeed: 4.5,
        couplings: []
      }
    ]
  },
  {
    id: 5,
    title: "V. Grand Conjunction",
    description: "Four celestial bodies linked in an intricate clockwork.",
    par: 6,
    planets: [
      {
        name: "Mercury",
        radiusFrac: 0.18,
        size: 9,
        color: "#d4b483",
        rimColor: "#f3d07a",
        startAngle: 0,
        targetAngle: 180,
        motorSpeed: 22,
        couplings: [{ target: 1, ratio: -0.5 }]
      },
      {
        name: "Tellus",
        radiusFrac: 0.31,
        size: 13,
        color: "#4ea8de",
        rimColor: "#90e0ef",
        hasMoon: true,
        startAngle: 90,
        targetAngle: 270,
        motorSpeed: 11,
        couplings: [{ target: 2, ratio: 1 }]
      },
      {
        name: "Jupiter",
        radiusFrac: 0.45,
        size: 20,
        color: "#d98a4e",
        rimColor: "#f5c396",
        startAngle: 225,
        targetAngle: 45,
        motorSpeed: 7,
        couplings: [{ target: 3, ratio: 0.5 }]
      },
      {
        name: "Neptune",
        radiusFrac: 0.58,
        size: 14,
        color: "#3b82f6",
        rimColor: "#93c5fd",
        startAngle: 315,
        targetAngle: 90,
        motorSpeed: 3.5,
        couplings: []
      }
    ]
  },
  {
    id: 6,
    title: "VI. Free-Play Observatory",
    description: "No puzzle limits — spin the brass gears or engage the motor.",
    par: 0,
    sandbox: true,
    planets: [
      {
        name: "Mercury",
        radiusFrac: 0.17,
        size: 8,
        color: "#d4b483",
        rimColor: "#f3d07a",
        startAngle: 20,
        targetAngle: null,
        motorSpeed: 36,
        couplings: []
      },
      {
        name: "Venus",
        radiusFrac: 0.27,
        size: 12,
        color: "#e89f58",
        rimColor: "#ffd29d",
        startAngle: 110,
        targetAngle: null,
        motorSpeed: 22,
        couplings: []
      },
      {
        name: "Tellus",
        radiusFrac: 0.38,
        size: 13,
        color: "#4ea8de",
        rimColor: "#90e0ef",
        hasMoon: true,
        startAngle: 200,
        targetAngle: null,
        motorSpeed: 15,
        couplings: []
      },
      {
        name: "Mars",
        radiusFrac: 0.48,
        size: 11,
        color: "#d95d39",
        rimColor: "#f0a287",
        startAngle: 290,
        targetAngle: null,
        motorSpeed: 10,
        couplings: []
      },
      {
        name: "Saturn",
        radiusFrac: 0.59,
        size: 18,
        color: "#e0c078",
        rimColor: "#fff0bd",
        hasRing: true,
        startAngle: 45,
        targetAngle: null,
        motorSpeed: 5,
        couplings: []
      }
    ]
  },
  {
    id: 7,
    title: "VII. Bimetallic Network",
    description: "Adjust Solar Heat (slider or [ / ]) to bend the linked bimetallic arms onto their sigils.",
    par: 4,
    hasBimetallic: true,
    initialHeat: 0.2,
    circuitLatches: [
      { id: "L1", ringIdx: 0, angle: 90, condition: "HEAT_WARM", label: "Warm Relay (≥30%)" },
      { id: "L2", ringIdx: 1, angle: 210, condition: "HEAT_CRITICAL", label: "Critical Relay (≥65%)" },
      { id: "L3", ringIdx: 2, angle: 330, condition: "PLANET_ALIGNED", label: "Conjunction Latch" }
    ],
    planets: [
      {
        name: "Ignis",
        radiusFrac: 0.22,
        size: 10,
        color: "#e89f58",
        rimColor: "#ffd29d",
        startAngle: 315,
        targetAngle: 45,
        motorSpeed: 12,
        couplings: [{ target: 1, ratio: 0.5 }],
        bimetallic: {
          armFrac: 0.14,
          maxBendDeg: 55,
          heatSensitivity: 1.0
        }
      },
      {
        name: "Aether",
        radiusFrac: 0.38,
        size: 13,
        color: "#4ea8de",
        rimColor: "#90e0ef",
        startAngle: 120,
        targetAngle: 180,
        motorSpeed: 8,
        couplings: [{ target: 2, ratio: -1 }],
        bimetallic: {
          armFrac: 0.16,
          maxBendDeg: -45,
          heatSensitivity: 1.2
        }
      },
      {
        name: "Chronos",
        radiusFrac: 0.54,
        size: 15,
        color: "#e0c078",
        rimColor: "#fff0bd",
        hasRing: true,
        startAngle: 240,
        targetAngle: 300,
        motorSpeed: -6,
        couplings: [],
        bimetallic: {
          armFrac: 0.15,
          maxBendDeg: 60,
          heatSensitivity: 0.9
        }
      }
    ]
  }
];
