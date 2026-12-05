window.SMART_HOME_DATA = {
  facilities: [
    {
      icon: "smartphone",
      title: "Mobile Application Control",
      desc: "Conveniently manage supported lighting, fans, and home appliances from one simple mobile app—with personalized automation settings. (Actual appliance controls live inside our dedicated Android app.)"
    },
    {
      icon: "globe",
      title: "Remote Access",
      desc: "Access and manage supported smart home functions remotely, even when you are away from home, for everyday flexibility and peace of mind."
    },
    {
      icon: "mic",
      title: "Voice Control",
      desc: "Use natural Hindi or English voice commands via the optional voice assistant device—such as “Turn on the living room lights.”, “Activate Cinema Mode.”, “Activate Night Mode.”, or “Activate Guest Mode.”"
    },
    {
      icon: "toggle",
      title: "Customized Physical Switch Panels",
      desc: "Use customized physical wall switches alongside the mobile app for familiar, reliable everyday access for every member of the household."
    },
    {
      icon: "spark",
      title: "Smart Sensors & Automatic Actions",
      desc: "Supported sensors can help automate selected lighting when movement is detected or adjust room lighting based on usage."
    },
    {
      icon: "sliders",
      title: "Personalized Home Automation",
      desc: "Every routine is personalized around your lifestyle, daily schedule, preferences, and room requirements rather than fixed presets."
    }
  ],
  voiceAssistant: {
    badge: "Optional Add-on",
    title: "Meet Your Personal Smart Voice Assistant",
    subtitle: "Your home, your language, your command.",
    summary: "An optional company-provided physical voice assistant device for hands-free home control in Hindi and English. You can purchase our main smart home automation service with or without this optional device.",
    hindiCommands: [
      "लाइट चालू कर दो।",
      "बेडरूम का पंखा बंद कर दो।",
      "गुड नाइट मोड चालू करो।",
      "सुबह 7 बजे मुझे जगा देना।"
    ],
    englishCommands: [
      "Turn on the living room lights.",
      "Switch off the bedroom fan.",
      "Activate Cinema Mode.",
      "Remind me about my meeting tomorrow morning."
    ],
    benefits: [
      "Hands-free everyday convenience",
      "Natural Hindi and English voice interaction",
      "Easy control of supported and configured appliances",
      "Quick access to configured lifestyle modes",
      "Personalized voice-based routines, where configured"
    ]
  },
  scheduledRoutines: {
    title: "Your Home Understands Your Schedule",
    subtitle: "Schedule reminders and personalized home routines for important dates, meetings, travel plans, and daily activities—going beyond an ordinary notification.",
    scenario: {
      event: "Important Meeting / Airport Journey",
      date: "14 December",
      wakeTime: "7:00 AM",
      points: [
        "Wakes you at 7:00 AM with a personalized morning announcement.",
        "Informs you that it is time to prepare for your meeting or journey.",
        "Turns on the configured geyser, if connected, supported, and permitted.",
        "Activates selected bedroom or bathroom lighting.",
        "Prepares other selected appliances according to your saved preferences."
      ],
      promptConfirm: "Good morning! You have an important meeting today. It's time to get ready. Would you like me to turn on the geyser?",
      promptAuto: "Good morning! Your meeting is today. I am starting your configured morning routine."
    },
    features: [
      "Date-based reminders",
      "Time-based reminders",
      "Important meeting reminders",
      "Airport and travel reminders",
      "Daily wake-up routines",
      "Morning preparation routines",
      "Bedtime reminders",
      "Personalized appliance schedules",
      "Custom recurring routines, where supported",
      "Voice-based reminder creation, where supported"
    ],
    morningSequence: [
      "Wake-up reminder at the selected time.",
      "Voice assistant gives a personalized greeting.",
      "Selected lights turn on.",
      "Geyser turns on if configured and permitted.",
      "Other selected appliances prepare according to your preferences.",
      "You receive a helpful reminder about the day's schedule."
    ]
  },
  roomComfort: {
    title: "Comfort That Adapts to Your Lifestyle",
    subtitle: "Maintain a comfortable environment in every room based on your selected preferences and installed equipment.",
    items: [
      "Room-wise comfort preferences",
      "Temperature-aware automation where suitable sensors and compatible appliances are installed",
      "Automatic fan or ventilation control where configured",
      "Personalized lighting preferences",
      "Scheduled room comfort settings",
      "Automatic actions based on selected conditions",
      "Separate preferences for bedrooms, living rooms, kitchens, and other areas"
    ]
  },
  kitchenEnvironment: {
    title: "A Smarter, More Comfortable Kitchen",
    subtitle: "Where suitable sensors and configured appliances are installed, your kitchen adapts naturally to cooking warmth and daily schedules.",
    example: "When the kitchen becomes warmer than the customer's selected comfort setting, the configured ventilation or fan can activate automatically.",
    items: [
      "Monitoring kitchen temperature",
      "Temperature-based ventilation or fan automation where supported",
      "Automatic actions when configured environmental conditions are reached",
      "Kitchen comfort scheduling",
      "Customized kitchen automation preferences"
    ]
  },
  lifestyleModes: [
    {
      id: "night",
      name: "Night Mode",
      voice: "Activate Night Mode.",
      tone: "calm",
      desc: "Prepares the home for a comfortable, restful bedtime environment.",
      actions: [
        "Turn off selected main lights",
        "Keep selected night or pathway lights on",
        "Adjust bedroom lighting",
        "Turn off selected configured appliances",
        "Prepare the home for bedtime"
      ]
    },
    {
      id: "cinema",
      name: "Cinema Mode",
      voice: "Activate Cinema Mode.",
      tone: "cinema",
      desc: "Creates a cozy, dimly illuminated movie-watching environment.",
      actions: [
        "Turn on the configured television or entertainment equipment, if selected",
        "Turn off selected main lights",
        "Activate selected ambient lighting",
        "Create a comfortable movie-watching environment"
      ]
    },
    {
      id: "gaming",
      name: "Gaming Mode",
      voice: "Activate Gaming Mode.",
      tone: "gaming",
      desc: "Prepares your selected room for a personalized gaming atmosphere.",
      actions: [
        "Activate selected gaming-area lighting",
        "Turn on configured entertainment appliances",
        "Create a personalized gaming atmosphere"
      ]
    },
    {
      id: "guest",
      name: "Guest Mode",
      voice: "Activate Guest Mode.",
      tone: "guest",
      desc: "Creates a warm, welcoming environment for visitors.",
      actions: [
        "Turn on selected entrance and living-room lights",
        "Activate decorative or showcase lighting",
        "Prepare a welcoming environment for visitors"
      ]
    },
    {
      id: "welcome",
      name: "Welcome Home Mode",
      voice: "Activate Welcome Home Mode.",
      tone: "welcome",
      desc: "Creates a comfortable arrival experience when you return home.",
      actions: [
        "Activate selected entrance and living-room lighting",
        "Start selected configured appliances",
        "Create a comfortable arrival experience"
      ]
    },
    {
      id: "away",
      name: "Away Mode",
      voice: "Activate Away Mode.",
      tone: "away",
      desc: "Helps prepare your home and manage everyday energy use when you step out.",
      actions: [
        "Turn off selected unnecessary lights and appliances",
        "Maintain selected configured lighting schedules",
        "Help customers manage their home's everyday energy use"
      ]
    },
    {
      id: "custom",
      name: "Custom Mode",
      voice: "Activate Reading Mode.",
      tone: "custom",
      desc: "Personalize your own modes—such as Reading Mode, Relax Mode, Party Mode, Work Mode, Morning Mode, or Dining Mode.",
      actions: [
        "Choose which lights and appliances participate",
        "Tailored to your installation and daily routine",
        "Activate via mobile app or supported voice command"
      ]
    }
  ],
  modeSteps: [
    {
      step: "STEP 1 — Choose Your Preference",
      title: "Select a Mode, Schedule, or Voice Command",
      desc: "The customer selects a mode, schedule, reminder, or voice command."
    },
    {
      step: "STEP 2 — Your Home Responds",
      title: "Configured Appliances Respond",
      desc: "The selected and configured appliances perform their assigned actions."
    },
    {
      step: "STEP 3 — Enjoy the Experience",
      title: "Environment Adapts to You",
      desc: "The room or home environment changes according to the customer's preferences."
    }
  ],
  optionalServices: [
    {
      badge: "Core Service",
      title: "Main Smart Home Automation Service",
      desc: "Room-by-room lighting, fan, and appliance automation with customized wall switches and the dedicated Android app."
    },
    {
      badge: "Optional Add-on",
      title: "Optional Personal Voice Assistant Device",
      desc: "Dedicated physical voice assistant supporting natural Hindi and English commands, reminders, and hands-free mode activation."
    },
    {
      badge: "Optional Add-on",
      title: "Additional Sensors & Customized Facilities",
      desc: "Motion, presence, room temperature, and kitchen comfort sensors added according to your home's layout."
    },
    {
      badge: "Tailored Setup",
      title: "Personalized Routines & Advanced Comfort",
      desc: "Custom date-based reminders, morning preparation sequences, and lifestyle modes configured to your routine."
    }
  ],
  rooms: [
    { name: "Living Room Automation", desc: "Coordinate main lighting, ambient accents, fans, and entertainment modes like Cinema or Guest Mode." },
    { name: "Bedroom Automation", desc: "Enjoy gentle evening dimming, Night Mode routines, bedside control, and convenient morning wake-up lighting." },
    { name: "Kitchen Automation", desc: "Bright task lighting, temperature-aware ventilation where configured, and everyday comfort scheduling." },
    { name: "Dining Area Automation", desc: "Warm, balanced illumination tailored for family dinners, hosting guests, or quiet evenings." },
    { name: "Bathroom Automation", desc: "Where applicable, subtle motion-triggered night lighting and scheduled geyser preparation with permission." },
    { name: "Balcony Automation", desc: "Soft outdoor evening lighting and scheduled dusk-to-night ambiance for relaxing outdoors." },
    { name: "Entrance & Corridor Automation", desc: "Welcoming foyer illumination on arrival and automatic pathway lighting when movement is detected." },
    { name: "Entertainment Room Automation", desc: "Switch effortlessly between Cinema Mode and Gaming Mode with coordinated lighting and entertainment devices." }
  ],
  propertyTypes: [
    { name: "Apartments", desc: "Clean, non-invasive smart upgrades tailored to modern apartment layouts and everyday routines." },
    { name: "Private Homes", desc: "Personalized room-by-room automation designed for family comfort and energy-conscious living." },
    { name: "Independent Houses", desc: "Seamless indoor, entrance, corridor, and balcony automation built around your floor plan." },
    { name: "Villas", desc: "Whole-residence lighting scenes, lifestyle modes, and coordinated multi-zone comfort." },
    { name: "Offices", desc: "Smart workspace lighting, meeting-room scenes, and automated after-hours shutoff routines." },
    { name: "Commercial Spaces", desc: "Polished ambiance for studios, showrooms, clinics, and hospitality suites tailored to your operations." }
  ],
  services: [
    {
      badge: "Residential",
      title: "Custom Home & Villa Automation",
      desc: "Personalized lighting, fan comfort, lifestyle modes, and customized wall switches tailored to your home."
    },
    {
      badge: "Commercial",
      title: "Office & Hospitality Automation",
      desc: "Welcoming reception lighting, meeting-room ambiance, and effortless closing routines for commercial spaces."
    },
    {
      badge: "Retrofit",
      title: "Clean Retrofit Upgrades",
      desc: "Upgrade existing rooms smoothly while keeping familiar wall switches accessible for every family member."
    },
    {
      badge: "Consultation",
      title: "Personalized Design & Onboarding",
      desc: "End-to-end site planning, lifestyle mode customization, and friendly mobile app onboarding."
    }
  ],
  pricingTiers: [
    {
      tier: "Essential Residence",
      subtitle: "Ideal for apartments and select-room upgrades",
      points: [
        "Tailored to your chosen rooms and switchboards",
        "Mobile app control alongside custom wall switches",
        "Custom lifestyle modes configured to your routine"
      ]
    },
    {
      tier: "Signature Home & Villa",
      subtitle: "Complete lifestyle modes, sensors & multi-room comfort",
      highlighted: true,
      points: [
        "Night, Cinema, Gaming, Guest & Welcome Home modes",
        "Optional voice assistant, smart reminders & comfort sensors",
        "Personalized consultation & family app onboarding"
      ]
    },
    {
      tier: "Commercial & Enterprise",
      subtitle: "Offices, studios, clinics & hospitality suites",
      points: [
        "Zone-based lighting and ambiance automation",
        "Scheduled opening and closing routines",
        "Scoped entirely to your space & requirements"
      ]
    }
  ],
  faqs: [
    {
      q: "Is the Personal Smart Voice Assistant compulsory?",
      a: "No. The Personal Smart Voice Assistant is an optional physical device add-on. You can purchase our main smart home automation service with or without it."
    },
    {
      q: "Why are fixed prices not listed?",
      a: "Every home is different. Final pricing depends on your property size, selected rooms, optional add-ons, and project complexity."
    },
    {
      q: "Can I choose whether scheduled appliances turn on automatically or ask for confirmation?",
      a: "Yes. You decide whether an appliance action in a morning or scheduled routine asks for your voice/app confirmation or runs automatically as configured."
    }
  ]
};
