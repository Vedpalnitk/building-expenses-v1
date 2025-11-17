export type ResidentSeed = {
  id: string;
  name: string;
  floor: string;
  role: string;
  contact: string;
  avatarUrl?: string;
};

export const defaultResidents: ResidentSeed[] = [
  {
    id: "resident-1",
    name: "Ananya Sharma",
    floor: "Floor-1",
    role: "Treasurer",
    contact: "ananya@b175.example",
  },
  {
    id: "resident-2",
    name: "Rohan Iyer",
    floor: "Floor-2",
    role: "Maintenance Lead",
    contact: "rohan@b175.example",
  },
  {
    id: "resident-3",
    name: "Meera Rao",
    floor: "Floor-3",
    role: "Security & Ops",
    contact: "meera@b175.example",
  },
  {
    id: "resident-4",
    name: "Dev Malhotra",
    floor: "Floor-4",
    role: "Finance",
    contact: "dev@b175.example",
  },
];
