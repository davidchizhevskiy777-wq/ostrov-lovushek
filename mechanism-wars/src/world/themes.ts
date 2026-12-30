import type { MapDef } from '../data/types';
export interface Theme { grass: [string, string]; lip: string; soil: [string, string, string]; crown: [string, string]; petals: string[]; sea: string; deep: string; foam: string; rock: string }
const T = (grass: [string, string], lip: string, soil: [string, string, string], crown: [string, string], petals: string[], sea = '#7BE9EC', deep = '#4FB2E8', rock = '#C9D3DC'): Theme => ({ grass, lip, soil, crown, petals, sea, deep, foam: '#F6FFFC', rock });
export const THEMES: Record<MapDef['theme'], Theme> = {
  meadow: T(['#A0E958', '#8FDF47'], '#7ACB42', ['#DFA164', '#CB8A4D', '#B67542'], ['#5FBF45', '#7FD655'], ['#FFD84A', '#FF9EBB', '#FFFFFF']),
  shore: T(['#B4E566', '#A2DB55'], '#8CC74A', ['#F0CB8D', '#E0B06F', '#C99254'], ['#4FB857', '#74D069'], ['#FFFFFF', '#FFC94A', '#FF8E6B'], '#8BF0E4', '#46B4E6'),
  garden: T(['#A6E96A', '#95DE5B'], '#7CCB4E', ['#DDA06B', '#C98957', '#B2744A'], ['#FFA9CB', '#FFC6DC'], ['#FF9EC4', '#FFFFFF', '#FFD2E3'], '#86E6F2', '#62B2EE'),
  lagoon: T(['#8FE57E', '#7EDA6E'], '#5FC768', ['#D9A56C', '#C58E57', '#AC7646'], ['#35B887', '#5FD3A0'], ['#FFFFFF', '#C8F5FF', '#FFE27A'], '#7FF3DD', '#3FB9DB'),
  mills: T(['#B0E85A', '#9EDD49'], '#84C840', ['#E2A862', '#CF914C', '#B97A3E'], ['#6CBF3F', '#8DD655'], ['#FF6F61', '#FFD84A', '#FFFFFF'], '#7FE6F0', '#54AEEA'),
  canyon: T(['#C3E06A', '#B3D45A'], '#98BF4C', ['#F2AE6A', '#E39350', '#C9763C'], ['#8DBB3F', '#ABD35A'], ['#FF8E5A', '#FFD25A', '#FFFFFF'], '#86E4E0', '#5AB3DE', '#E7A868'),
  ice: T(['#C4ECAE', '#B2E39C'], '#F4FBFF', ['#FFF0D2', '#F3DDB6', '#E0C698'], ['#6CC79C', '#F3FCFF'], ['#FFFFFF', '#BFE9FF', '#FFE9A8'], '#A6F0F4', '#66BDEB', '#F1F6F8'),
  sun: T(['#C0EB57', '#AFDF47'], '#8FCB3F', ['#F4C77D', '#E3AC5F', '#CC8F45'], ['#4CB950', '#7ED15A'], ['#FFC933', '#FF7F6B', '#FFFFFF'], '#7DF0E2', '#3FB2E8'),
};
