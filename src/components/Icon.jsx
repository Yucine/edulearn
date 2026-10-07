import {
  Calculator, BookOpen, Atom, Languages, Flame, Snowflake, Gem, Trophy,
  Zap, RotateCcw, Lightbulb, Footprints, Sparkles, TrendingUp, TrendingDown,
  Star, Lock, Check, X, ChevronRight, ChevronLeft, ChevronUp, ChevronDown, Home, LayoutGrid, User,
  Award, Crown, ShoppingBag, ArrowRight, Timer, Target, Rocket, Minus, FileCheck, Info, Globe, Mail, Phone, Plus,
  Copy, Trash2, Heart, Users, PenLine, Type, Scale, Ruler, Clock, Car, Gauge, Apple, Cog, CircleDot, Battery, Cat, Bird, Bot, Wand2, Smile, Medal,
} from 'lucide-react'

const ICONS = {
  Calculator, BookOpen, Atom, Languages, Flame, Snowflake, Gem, Trophy,
  Zap, RotateCcw, Lightbulb, Footprints, Sparkles, TrendingUp, TrendingDown,
  Star, Lock, Check, X, ChevronRight, ChevronLeft, ChevronUp, ChevronDown, Home, LayoutGrid, User,
  Award, Crown, ShoppingBag, ArrowRight, Timer, Target, Rocket, Minus, FileCheck, Info, Globe, Mail, Phone, Plus,
  Copy, Trash2, Heart, Users, PenLine, Type, Scale, Ruler, Clock, Car, Gauge, Apple, Cog, CircleDot, Battery, Cat, Bird, Bot, Wand2, Smile, Medal,
}

export default function Icon({ name, size = 20, className = '', strokeWidth = 2.2, style }) {
  const Cmp = ICONS[name] || Star
  return <Cmp size={size} className={className} strokeWidth={strokeWidth} style={style} />
}
