// A virtual pointer that stays: the devkit's vptr (scripts/devkit/lib/vptr.c) ends at once, and the compositor then drops its device, so the
// seat loses its pointer and a client never sees the pointer leave a surface it has entered. This one keeps one device and takes commands as
// lines from a FIFO, so a hover can be entered, kept and left (scripts/multiscreen.sh, `dev at`).
//
//   vptrd FIFO                  runs until it reads `quit` or the compositor goes
//   move X Y W H                put the pointer at X,Y of a layout W by H pixels
//   press | release             the left button, rpress | rrelease the right
//
// It refuses what vptr refuses: a socket that is not inside DEVKIT_ONLY_SOCKET_UNDER, or an output that is not named HEADLESS-n.
#include <fcntl.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>
#include <unistd.h>
#include <wayland-client.h>
#include "wlr-virtual-pointer-unstable-v1-client-protocol.h"

static struct wl_seat *seat;
static int n_outputs, n_bad_outputs;
static struct zwlr_virtual_pointer_manager_v1 *manager;

static int headless_name(const char *name) {
  if (strncmp(name, "HEADLESS-", 9)) return 0;
  const char *d = name + 9;
  if (!*d) return 0;
  for (; *d; d++) if (*d < '0' || *d > '9') return 0;
  return 1;
}
static void output_geometry(void *d, struct wl_output *o, int32_t x, int32_t y, int32_t pw, int32_t ph, int32_t sp, const char *mk, const char *md, int32_t t) { (void)d; (void)o; (void)x; (void)y; (void)pw; (void)ph; (void)sp; (void)mk; (void)md; (void)t; }
static void output_mode(void *d, struct wl_output *o, uint32_t f, int32_t w, int32_t h, int32_t r) { (void)d; (void)o; (void)f; (void)w; (void)h; (void)r; }
static void output_done(void *d, struct wl_output *o) { (void)d; (void)o; }
static void output_scale(void *d, struct wl_output *o, int32_t f) { (void)d; (void)o; (void)f; }
static void output_name(void *d, struct wl_output *o, const char *name) { (void)d; (void)o; n_outputs++; if (!headless_name(name)) n_bad_outputs++; }
static void output_description(void *d, struct wl_output *o, const char *t) { (void)d; (void)o; (void)t; }
static const struct wl_output_listener output_listener = { output_geometry, output_mode, output_done, output_scale, output_name, output_description };

static void global(void *data, struct wl_registry *reg, uint32_t name, const char *iface, uint32_t version) {
  (void)data;
  if (!strcmp(iface, wl_output_interface.name) && version >= 4) {
    struct wl_output *o = wl_registry_bind(reg, name, &wl_output_interface, 4);
    wl_output_add_listener(o, &output_listener, NULL);
  } else if (!strcmp(iface, wl_seat_interface.name)) seat = wl_registry_bind(reg, name, &wl_seat_interface, 1);
  else if (!strcmp(iface, zwlr_virtual_pointer_manager_v1_interface.name))
    manager = wl_registry_bind(reg, name, &zwlr_virtual_pointer_manager_v1_interface, 1);
}
static void global_remove(void *data, struct wl_registry *reg, uint32_t name) { (void)data; (void)reg; (void)name; }
static const struct wl_registry_listener listener = { global, global_remove };

static uint32_t now_ms(void) {
  struct timespec ts;
  clock_gettime(CLOCK_MONOTONIC, &ts);
  return (uint32_t)(ts.tv_sec * 1000 + ts.tv_nsec / 1000000);
}

int main(int argc, char **argv) {
  if (argc != 2) { fprintf(stderr, "usage: vptrd FIFO\n"); return 2; }
  const char *wd = getenv("WAYLAND_DISPLAY"), *only = getenv("DEVKIT_ONLY_SOCKET_UNDER");
  if (!wd || !*wd || !only || !*only) { fprintf(stderr, "vptrd: refusing: WAYLAND_DISPLAY and DEVKIT_ONLY_SOCKET_UNDER must be set\n"); return 3; }
  size_t n = strlen(only);
  if (strncmp(wd, only, n) || wd[n] != '/' || strstr(wd, "/../")) { fprintf(stderr, "vptrd: refusing: %s is not a socket inside %s\n", wd, only); return 3; }
  struct wl_display *display = wl_display_connect(NULL);
  if (!display) { fprintf(stderr, "vptrd: cannot connect\n"); return 1; }
  struct wl_registry *registry = wl_display_get_registry(display);
  wl_registry_add_listener(registry, &listener, NULL);
  wl_display_roundtrip(display);
  wl_display_roundtrip(display);
  if (n_outputs == 0 || n_bad_outputs > 0 || !manager || !seat) { fprintf(stderr, "vptrd: refusing: not a headless session, or no virtual pointer\n"); return 3; }
  struct zwlr_virtual_pointer_v1 *ptr = zwlr_virtual_pointer_manager_v1_create_virtual_pointer(manager, seat);
  int fd = open(argv[1], O_RDWR);
  if (fd < 0) { perror("vptrd: fifo"); return 1; }
  FILE *in = fdopen(fd, "r");
  char line[256];
  while (fgets(line, sizeof line, in)) {
    unsigned x, y, w, h;
    if (!strncmp(line, "quit", 4)) break;
    if (sscanf(line, "move %u %u %u %u", &x, &y, &w, &h) == 4) zwlr_virtual_pointer_v1_motion_absolute(ptr, now_ms(), x, y, w, h);
    else if (!strncmp(line, "press", 5)) zwlr_virtual_pointer_v1_button(ptr, now_ms(), 0x110, WL_POINTER_BUTTON_STATE_PRESSED);
    else if (!strncmp(line, "release", 7)) zwlr_virtual_pointer_v1_button(ptr, now_ms(), 0x110, WL_POINTER_BUTTON_STATE_RELEASED);
    else if (!strncmp(line, "rpress", 6)) zwlr_virtual_pointer_v1_button(ptr, now_ms(), 0x111, WL_POINTER_BUTTON_STATE_PRESSED);
    else if (!strncmp(line, "rrelease", 8)) zwlr_virtual_pointer_v1_button(ptr, now_ms(), 0x111, WL_POINTER_BUTTON_STATE_RELEASED);
    zwlr_virtual_pointer_v1_frame(ptr);
    wl_display_roundtrip(display);
  }
  zwlr_virtual_pointer_v1_destroy(ptr);
  wl_display_roundtrip(display);
  wl_display_disconnect(display);
  return 0;
}
