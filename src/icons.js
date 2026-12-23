import activity from 'lucide/icons/activity.svg?raw'
import aperture from 'lucide/icons/aperture.svg?raw'
import arrow_down from 'lucide/icons/arrow-down.svg?raw'
import arrow_down_right from 'lucide/icons/arrow-down-right.svg?raw'
import arrow_up_right from 'lucide/icons/arrow-up-right.svg?raw'
import box from 'lucide/icons/box.svg?raw'
import chart_no_axes_combined from 'lucide/icons/chart-no-axes-combined.svg?raw'
import chevron_down from 'lucide/icons/chevron-down.svg?raw'
import chevron_left from 'lucide/icons/chevron-left.svg?raw'
import chevron_right from 'lucide/icons/chevron-right.svg?raw'
import circle_help from 'lucide/icons/circle-help.svg?raw'
import clock_3 from 'lucide/icons/clock-3.svg?raw'
import download from 'lucide/icons/download.svg?raw'
import focus from 'lucide/icons/focus.svg?raw'
import layers_2 from 'lucide/icons/layers-2.svg?raw'
import layout_dashboard from 'lucide/icons/layout-dashboard.svg?raw'
import lock_keyhole from 'lucide/icons/lock-keyhole.svg?raw'
import menu from 'lucide/icons/menu.svg?raw'
import move_horizontal from 'lucide/icons/move-horizontal.svg?raw'
import orbit from 'lucide/icons/orbit.svg?raw'
import plus from 'lucide/icons/plus.svg?raw'
import rotate_ccw from 'lucide/icons/rotate-ccw.svg?raw'
import ruler from 'lucide/icons/ruler.svg?raw'
import scan from 'lucide/icons/scan.svg?raw'
import scan_line from 'lucide/icons/scan-line.svg?raw'
import settings_2 from 'lucide/icons/settings-2.svg?raw'
import shield_check from 'lucide/icons/shield-check.svg?raw'
import upload from 'lucide/icons/upload.svg?raw'
import weight from 'lucide/icons/weight.svg?raw'
import x from 'lucide/icons/x.svg?raw'
import trash_2 from 'lucide/icons/trash-2.svg?raw'
import check from 'lucide/icons/check.svg?raw'
import panel_top from 'lucide/icons/panel-top.svg?raw'
import calendar_days from 'lucide/icons/calendar-days.svg?raw'

const icons = {
  'activity': activity,
  'aperture': aperture,
  'arrow-down': arrow_down,
  'arrow-down-right': arrow_down_right,
  'arrow-up-right': arrow_up_right,
  'box': box,
  'chart-no-axes-combined': chart_no_axes_combined,
  'chevron-down': chevron_down,
  'chevron-left': chevron_left,
  'chevron-right': chevron_right,
  'circle-help': circle_help,
  'clock-3': clock_3,
  'download': download,
  'focus': focus,
  'layers-2': layers_2,
  'layout-dashboard': layout_dashboard,
  'lock-keyhole': lock_keyhole,
  'menu': menu,
  'move-horizontal': move_horizontal,
  'orbit': orbit,
  'plus': plus,
  'rotate-ccw': rotate_ccw,
  'ruler': ruler,
  'scan': scan,
  'scan-line': scan_line,
  'settings-2': settings_2,
  'shield-check': shield_check,
  'upload': upload,
  'weight': weight,
  'x': x,
  'trash-2': trash_2,
  'check': check,
  'panel-top': panel_top,
  'calendar-days': calendar_days,
}

export const icon = name => icons[name] || ''
