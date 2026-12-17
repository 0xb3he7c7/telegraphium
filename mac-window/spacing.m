// Electron sets the group origin. AppKit can later restore its compact
// spacing during layout, so keep the two trailing buttons aligned.
#import <AppKit/AppKit.h>
#import <QuartzCore/QuartzCore.h>
#include <node_api.h>

@interface TQQWindowSpacing : NSObject
@property CGFloat original;
@property NSPoint displacedOrigin;
@property (weak) NSWindow *window;
@property BOOL pending;
@property (weak) NSView *frameView;
@property (strong) NSColor *background;
@property (copy) NSString *curve;
@property CGFloat radius;
@property BOOL masked, opaque, hadLayer;
- (void)roundWindow:(NSWindow *)window;
- (void)restoreWindow:(NSWindow *)window;
- (void)applyTo:(NSWindow *)window active:(BOOL)active;
@end

@implementation TQQWindowSpacing
// Match the 20 pt rail plus its 8 pt inset. Clip the whole frame, including
// the title bar, so the old window background cannot show through the corners.
- (void)roundWindow:(NSWindow *)window {
  NSView *frame = window.contentView.superview ?: window.contentView;
  if (!frame || !NSEqualSizes(frame.bounds.size, window.frame.size)) return;
  if (!_frameView) {
    _frameView = frame;
    _hadLayer = frame.wantsLayer;
    _background = window.backgroundColor;
    _opaque = window.opaque;
    frame.wantsLayer = YES;
    _radius = frame.layer.cornerRadius;
    _curve = frame.layer.cornerCurve;
    _masked = frame.layer.masksToBounds;
    window.opaque = NO;
    window.backgroundColor = NSColor.clearColor;
  }
  CALayer *layer = _frameView.layer;
  if (layer.cornerRadius == 28 && layer.masksToBounds &&
      [layer.cornerCurve isEqualToString:kCACornerCurveContinuous]) return;
  layer.cornerCurve = kCACornerCurveContinuous;
  layer.cornerRadius = 28;
  layer.masksToBounds = YES;
  [window invalidateShadow];
}
- (void)restoreWindow:(NSWindow *)window {
  if (!_background) return;
  _frameView.layer.cornerRadius = _radius;
  _frameView.layer.cornerCurve = _curve;
  _frameView.layer.masksToBounds = _masked;
  if (!_hadLayer) _frameView.wantsLayer = NO;
  window.backgroundColor = _background;
  window.opaque = _opaque;
  [window invalidateShadow];
}
- (void)applyTo:(NSWindow *)window active:(BOOL)active {
  NSButton *red = [window standardWindowButton:NSWindowCloseButton];
  NSButton *yellow = [window standardWindowButton:NSWindowMiniaturizeButton];
  NSButton *green = [window standardWindowButton:NSWindowZoomButton];
  if (!red.superview || !yellow.superview || !green.superview) return;
  // QQ can reset the entire group after Electron has positioned it. Keep
  // the anchor relative to the top edge so height changes don't move it.
  CGFloat height = NSHeight(window.frame);
  NSRect rect = [red convertRect:red.bounds toView:nil];
  NSPoint origin = NSMakePoint(NSMidX(rect), height - NSMidY(rect));
  CGFloat pitch = NSMidX([yellow convertRect:yellow.bounds toView:nil]) - origin.x;
  if (!_original) {
    if (!active || pitch < 14 || pitch > 32) return;
    _original = pitch;
  }
  BOOL aligned = fabs(origin.x - 26) < 0.25 && fabs(origin.y - 26) < 0.25;
  if (active) {
    if (!aligned) _displacedOrigin = origin;
    origin = NSMakePoint(26, 26);
  } else if (aligned && _displacedOrigin.x > 0) {
    // Restore a position requested by the host while the rail was active.
    origin = _displacedOrigin;
  }
  CGFloat step = active ? 23 : _original;
  NSButton *buttons[] = {red, yellow, green};
  for (int i = 0; i < 3; i++) {
    NSButton *button = buttons[i];
    NSPoint target = NSMakePoint(origin.x + step * i, height - origin.y);
    NSPoint local = [button.superview convertPoint:target fromView:nil];
    NSRect frame = button.frame;
    CGFloat dx = local.x - NSMidX(frame), dy = local.y - NSMidY(frame);
    if (fabs(dx) < 0.25 && fabs(dy) < 0.25) continue;
    NSPoint point = NSMakePoint(frame.origin.x + dx, frame.origin.y + dy);
    [button setFrameOrigin:point];
  }
}
- (void)layoutChanged:(NSNotification *)note {
  // A single titlebar layout can move each button several times without
  // firing NSWindowDidUpdate. Read the settled frames once, after layout.
  if (_pending) return;
  _pending = YES;
  __weak TQQWindowSpacing *weakSelf = self;
  dispatch_async(dispatch_get_main_queue(), ^{
    TQQWindowSpacing *layout = weakSelf;
    NSWindow *window = layout.window;
    if (window && !(window.styleMask & NSWindowStyleMaskFullScreen)) {
      [layout roundWindow:window];
      [layout applyTo:window active:YES];
    }
    layout.pending = NO;
  });
}
@end

static napi_value spacing(napi_env env, napi_callback_info info) {
  size_t count = 2;
  napi_value args[2], result;
  uint32_t number;
  bool on;
  if (![NSThread isMainThread] ||
      napi_get_cb_info(env, info, &count, args, NULL, NULL) != napi_ok || count != 2 ||
      napi_get_value_uint32(env, args[0], &number) != napi_ok || !number ||
      napi_get_value_bool(env, args[1], &on) != napi_ok) return NULL;

  NSWindow *window = [NSApp windowWithWindowNumber:number];
  if (!window) return NULL;
  static NSMapTable<NSWindow *, TQQWindowSpacing *> *layouts;
  if (!layouts) layouts = [NSMapTable weakToStrongObjectsMapTable];
  TQQWindowSpacing *layout = [layouts objectForKey:window];
  NSNotificationCenter *center = NSNotificationCenter.defaultCenter;
  if (on) {
    if (!layout) {
      layout = [TQQWindowSpacing new];
      layout.window = window;
      [layouts setObject:layout forKey:window];
      [center addObserver:layout selector:@selector(layoutChanged:) name:NSWindowDidResizeNotification object:window];
      for (NSNumber *type in @[@(NSWindowCloseButton), @(NSWindowMiniaturizeButton), @(NSWindowZoomButton)]) {
        NSButton *button = [window standardWindowButton:type.unsignedIntegerValue];
        if (button) [center addObserver:layout selector:@selector(layoutChanged:)
                                  name:NSViewFrameDidChangeNotification object:button];
      }
    }
    [layout roundWindow:window];
    [layout applyTo:window active:YES];
  } else if (layout) {
    [center removeObserver:layout];
    layout.window = nil;
    [layout restoreWindow:window];
    if (layout.original) [layout applyTo:window active:NO];
    [layouts removeObjectForKey:window];
  }
  napi_get_boolean(env, true, &result);
  return result;
}

NAPI_MODULE_INIT() {
  napi_value fn;
  napi_create_function(env, "spacing", NAPI_AUTO_LENGTH, spacing, NULL, &fn);
  return fn;
}
